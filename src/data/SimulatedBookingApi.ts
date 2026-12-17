import {
  type Appointment,
  type Clock,
  type Hold,
  type Professional,
  type Service,
  type ShopPolicy,
  type Slot,
  busyIntervalsFor,
  computeAvailableSlots,
  evaluateChange,
  finalPriceCents,
  holdExpiry,
  isHoldActive,
  localDateOf,
  overlaps,
  toInterval,
} from '@/domain';

import {
  type AvailabilityQuery,
  type BookingApi,
  BookingApiError,
  type ConfirmRequest,
  type HoldRequest,
} from './BookingApi';

export interface SimulationConfig {
  latencyMs: number;
  /** Falha antes de processar: nada muda no servidor. */
  failureRate: number;
  /** Processa e "perde" a resposta: o cliente vê erro de rede, mas a operação aconteceu. */
  lostResponseRate: number;
  /** Ao reservar, outro cliente pega o horário antes. */
  competitorRate: number;
}

export const NO_FAILURES: SimulationConfig = {
  latencyMs: 0,
  failureRate: 0,
  lostResponseRate: 0,
  competitorRate: 0,
};

export interface SimulatedBookingApiOptions {
  shop: ShopPolicy;
  services: readonly Service[];
  professionals: readonly Professional[];
  clock: Clock;
  config?: Partial<SimulationConfig>;
  random?: () => number;
  newId?: () => string;
  delay?: (ms: number) => Promise<void>;
  initialAppointments?: readonly Appointment[];
}

const COMPETITOR_ID = 'customer-competitor';

interface IdempotencyRecord {
  holdId: string;
  appointmentId: string;
}

export class SimulatedBookingApi implements BookingApi {
  private readonly appointments = new Map<string, Appointment>();
  private readonly holds = new Map<string, Hold>();
  private readonly idempotency = new Map<string, IdempotencyRecord>();
  private readonly config: SimulationConfig;
  private readonly random: () => number;
  private readonly newId: () => string;
  private readonly delay: (ms: number) => Promise<void>;
  private sequence = 0;

  constructor(private readonly options: SimulatedBookingApiOptions) {
    this.config = { ...NO_FAILURES, ...options.config };
    this.random = options.random ?? Math.random;
    this.newId = options.newId ?? (() => `sim-${++this.sequence}`);
    this.delay =
      options.delay ?? ((ms) => new Promise((resolve) => setTimeout(resolve, Math.max(0, ms))));
    for (const appointment of options.initialAppointments ?? []) {
      this.appointments.set(appointment.id, { ...appointment });
    }
  }

  listServices(): Promise<Service[]> {
    return this.run(() => this.options.services.map((s) => ({ ...s })));
  }

  listProfessionals(serviceId: string): Promise<Professional[]> {
    return this.run(() => {
      this.service(serviceId);
      return this.options.professionals.filter((p) => p.serviceIds.includes(serviceId));
    });
  }

  getAvailability(query: AvailabilityQuery): Promise<Slot[]> {
    return this.run(() => this.slotsFor(query.serviceId, query.professionalId, query.date));
  }

  createHold(request: HoldRequest): Promise<Hold> {
    return this.run(() => {
      const service = this.service(request.serviceId);
      const now = this.options.clock.now();
      this.dropHoldsOf(request.customerId);

      const date = localDateOf(Date.parse(request.startUtc), this.options.shop.timeZone);
      const slot = this.slotsFor(service.id, request.professionalId, date).find(
        (s) => s.startUtc === request.startUtc,
      );
      if (!slot) throw new BookingApiError('slot_taken', 'Horário indisponível');

      if (this.random() < this.config.competitorRate) {
        this.insertCompetitorAppointment(service, request.professionalId, slot);
        throw new BookingApiError('slot_taken', 'Outro cliente reservou este horário');
      }

      const hold: Hold = {
        id: this.newId(),
        serviceId: service.id,
        professionalId: request.professionalId,
        customerId: request.customerId,
        startUtc: slot.startUtc,
        endUtc: slot.endUtc,
        createdAtUtc: now.toISOString(),
        expiresAtUtc: holdExpiry(now, this.options.shop.holdTtlMinutes),
      };
      this.holds.set(hold.id, hold);
      return { ...hold };
    });
  }

  releaseHold(holdId: string, customerId: string): Promise<void> {
    return this.run(() => {
      const hold = this.holds.get(holdId);
      if (hold?.customerId === customerId) this.holds.delete(holdId);
    });
  }

  confirmHold(request: ConfirmRequest): Promise<Appointment> {
    return this.run(() => {
      const previous = this.idempotency.get(request.idempotencyKey);
      if (previous) {
        if (previous.holdId !== request.holdId) {
          throw new BookingApiError('invalid_request', 'Chave de idempotência reutilizada');
        }
        return { ...this.appointments.get(previous.appointmentId)! };
      }

      const now = this.options.clock.now();
      const hold = this.holds.get(request.holdId);
      if (!hold || hold.customerId !== request.customerId || !isHoldActive(hold, now)) {
        this.holds.delete(request.holdId);
        throw new BookingApiError('hold_expired', 'A reserva provisória expirou');
      }

      const clash = [...this.appointments.values()].some(
        (a) =>
          a.status === 'confirmed' &&
          a.professionalId === hold.professionalId &&
          overlaps(toInterval(a), toInterval(hold)),
      );
      if (clash) throw new BookingApiError('slot_taken', 'Horário já ocupado');

      let replaced: Appointment | undefined;
      if (request.replacesAppointmentId) {
        replaced = this.ownedAppointment(request.replacesAppointmentId, request.customerId);
        const decision = evaluateChange(replaced, now, this.options.shop);
        if (!decision.allowed) throw new BookingApiError('policy_violation', decision.reason);
      }

      const service = this.service(hold.serviceId);
      const professional = this.professional(hold.professionalId);
      const appointment: Appointment = {
        id: this.newId(),
        serviceId: service.id,
        serviceName: service.name,
        professionalId: professional.id,
        professionalName: professional.name,
        customerId: hold.customerId,
        startUtc: hold.startUtc,
        endUtc: hold.endUtc,
        priceCents: finalPriceCents(service.priceCents, this.options.shop.onlineDiscountBps),
        status: 'confirmed',
        ...(replaced ? { rescheduledFromId: replaced.id } : {}),
      };

      if (replaced) this.appointments.set(replaced.id, { ...replaced, status: 'cancelled' });
      this.appointments.set(appointment.id, appointment);
      this.holds.delete(hold.id);
      this.idempotency.set(request.idempotencyKey, {
        holdId: hold.id,
        appointmentId: appointment.id,
      });
      return { ...appointment };
    });
  }

  listAppointments(customerId: string): Promise<Appointment[]> {
    return this.run(() =>
      [...this.appointments.values()]
        .filter((a) => a.customerId === customerId)
        .sort((a, b) => Date.parse(a.startUtc) - Date.parse(b.startUtc))
        .map((a) => ({ ...a })),
    );
  }

  cancelAppointment(appointmentId: string, customerId: string): Promise<Appointment> {
    return this.run(() => {
      const appointment = this.ownedAppointment(appointmentId, customerId);
      const decision = evaluateChange(appointment, this.options.clock.now(), this.options.shop);
      if (!decision.allowed) throw new BookingApiError('policy_violation', decision.reason);
      const cancelled: Appointment = { ...appointment, status: 'cancelled' };
      this.appointments.set(appointmentId, cancelled);
      return { ...cancelled };
    });
  }

  private async run<T>(operation: () => T): Promise<T> {
    await this.delay(this.config.latencyMs);
    if (this.random() < this.config.failureRate) {
      throw new BookingApiError('network', 'Sem conexão com o servidor');
    }
    const result = operation();
    if (this.random() < this.config.lostResponseRate) {
      throw new BookingApiError('network', 'Resposta perdida');
    }
    return result;
  }

  private slotsFor(serviceId: string, professionalId: string, date: string): Slot[] {
    const now = this.options.clock.now();
    const busy = busyIntervalsFor(
      professionalId,
      this.appointments.values(),
      this.holds.values(),
      now,
    );
    return computeAvailableSlots({
      date,
      service: this.service(serviceId),
      professional: this.professional(professionalId),
      shop: this.options.shop,
      busy,
      now,
    });
  }

  private dropHoldsOf(customerId: string): void {
    for (const [id, hold] of this.holds) {
      if (hold.customerId === customerId) this.holds.delete(id);
    }
  }

  private insertCompetitorAppointment(service: Service, professionalId: string, slot: Slot): void {
    const professional = this.professional(professionalId);
    const id = this.newId();
    this.appointments.set(id, {
      id,
      serviceId: service.id,
      serviceName: service.name,
      professionalId,
      professionalName: professional.name,
      customerId: COMPETITOR_ID,
      startUtc: slot.startUtc,
      endUtc: slot.endUtc,
      priceCents: service.priceCents,
      status: 'confirmed',
    });
  }

  private service(id: string): Service {
    const service = this.options.services.find((s) => s.id === id);
    if (!service) throw new BookingApiError('not_found', `Serviço ${id} não encontrado`);
    return service;
  }

  private professional(id: string): Professional {
    const professional = this.options.professionals.find((p) => p.id === id);
    if (!professional) throw new BookingApiError('not_found', `Profissional ${id} não encontrado`);
    return professional;
  }

  private ownedAppointment(id: string, customerId: string): Appointment {
    const appointment = this.appointments.get(id);
    if (!appointment || appointment.customerId !== customerId) {
      throw new BookingApiError('not_found', 'Agendamento não encontrado');
    }
    return appointment;
  }
}

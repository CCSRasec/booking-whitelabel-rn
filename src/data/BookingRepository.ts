import type { Appointment, Hold, LocalDate, Professional, Service, Slot } from '@/domain';

import { type BookingApi, BookingApiError } from './BookingApi';
import { type Result, fail, ok } from './result';

export type BookingFailure =
  | { kind: 'offline' }
  | { kind: 'conflict' }
  | { kind: 'hold_expired' }
  | { kind: 'not_allowed'; reason: string }
  | { kind: 'unknown' };

export interface ConfirmInput {
  hold: Hold;
  idempotencyKey: string;
  replacesAppointmentId?: string;
}

export interface BookingRepositoryOptions {
  customerId: string;
  /** Tentativas extras só na confirmação, que é idempotente. */
  confirmRetries?: number;
  retryDelayMs?: number;
  delay?: (ms: number) => Promise<void>;
}

export class BookingRepository {
  private readonly confirmRetries: number;
  private readonly retryDelayMs: number;
  private readonly delay: (ms: number) => Promise<void>;

  constructor(
    private readonly api: BookingApi,
    private readonly options: BookingRepositoryOptions,
  ) {
    this.confirmRetries = options.confirmRetries ?? 2;
    this.retryDelayMs = options.retryDelayMs ?? 400;
    this.delay = options.delay ?? ((ms) => new Promise((resolve) => setTimeout(resolve, ms)));
  }

  get customerId(): string {
    return this.options.customerId;
  }

  services(): Promise<Result<Service[], BookingFailure>> {
    return guard(() => this.api.listServices());
  }

  professionals(serviceId: string): Promise<Result<Professional[], BookingFailure>> {
    return guard(() => this.api.listProfessionals(serviceId));
  }

  availability(
    serviceId: string,
    professionalId: string,
    date: LocalDate,
  ): Promise<Result<Slot[], BookingFailure>> {
    return guard(() => this.api.getAvailability({ serviceId, professionalId, date }));
  }

  hold(
    serviceId: string,
    professionalId: string,
    slot: Slot,
  ): Promise<Result<Hold, BookingFailure>> {
    return guard(() =>
      this.api.createHold({
        serviceId,
        professionalId,
        startUtc: slot.startUtc,
        customerId: this.options.customerId,
      }),
    );
  }

  async release(holdId: string): Promise<void> {
    // Melhor esforço: se falhar, o hold expira sozinho no servidor.
    await guard(() => this.api.releaseHold(holdId, this.options.customerId));
  }

  async confirm(input: ConfirmInput): Promise<Result<Appointment, BookingFailure>> {
    const request = {
      holdId: input.hold.id,
      customerId: this.options.customerId,
      idempotencyKey: input.idempotencyKey,
      ...(input.replacesAppointmentId
        ? { replacesAppointmentId: input.replacesAppointmentId }
        : {}),
    };
    let attempt = 0;
    for (;;) {
      const result = await guard(() => this.api.confirmHold(request));
      if (result.ok || result.error.kind !== 'offline' || attempt >= this.confirmRetries) {
        return result;
      }
      attempt += 1;
      await this.delay(this.retryDelayMs * attempt);
    }
  }

  appointments(): Promise<Result<Appointment[], BookingFailure>> {
    return guard(() => this.api.listAppointments(this.options.customerId));
  }

  cancel(appointmentId: string): Promise<Result<Appointment, BookingFailure>> {
    return guard(() => this.api.cancelAppointment(appointmentId, this.options.customerId));
  }
}

async function guard<T>(call: () => Promise<T>): Promise<Result<T, BookingFailure>> {
  try {
    return ok(await call());
  } catch (error) {
    return fail(toFailure(error));
  }
}

export function toFailure(error: unknown): BookingFailure {
  if (!(error instanceof BookingApiError)) return { kind: 'unknown' };
  switch (error.code) {
    case 'network':
      return { kind: 'offline' };
    case 'slot_taken':
      return { kind: 'conflict' };
    case 'hold_expired':
      return { kind: 'hold_expired' };
    case 'policy_violation':
      return { kind: 'not_allowed', reason: error.message };
    default:
      return { kind: 'unknown' };
  }
}

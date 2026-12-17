import type { Appointment, Hold, LocalDate, Professional, Service, Slot } from '@/domain';

export type BookingErrorCode =
  'network' | 'slot_taken' | 'hold_expired' | 'not_found' | 'policy_violation' | 'invalid_request';

export class BookingApiError extends Error {
  constructor(
    readonly code: BookingErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'BookingApiError';
  }
}

export interface AvailabilityQuery {
  serviceId: string;
  professionalId: string;
  date: LocalDate;
}

export interface HoldRequest {
  serviceId: string;
  professionalId: string;
  startUtc: string;
  customerId: string;
}

export interface ConfirmRequest {
  holdId: string;
  customerId: string;
  /** Mesma chave = mesma operação: repetir a chamada devolve o mesmo agendamento. */
  idempotencyKey: string;
  replacesAppointmentId?: string;
}

/** Contrato do backend. Erros chegam como `BookingApiError`. */
export interface BookingApi {
  listServices(): Promise<Service[]>;
  listProfessionals(serviceId: string): Promise<Professional[]>;
  getAvailability(query: AvailabilityQuery): Promise<Slot[]>;
  createHold(request: HoldRequest): Promise<Hold>;
  releaseHold(holdId: string, customerId: string): Promise<void>;
  confirmHold(request: ConfirmRequest): Promise<Appointment>;
  listAppointments(customerId: string): Promise<Appointment[]>;
  cancelAppointment(appointmentId: string, customerId: string): Promise<Appointment>;
}

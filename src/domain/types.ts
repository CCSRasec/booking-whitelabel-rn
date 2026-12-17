import type { Cents } from './money';

/** Data de calendário no fuso da loja, `YYYY-MM-DD`. */
export type LocalDate = string;

/** 0 = domingo … 6 = sábado. */
export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export interface TimeRange {
  start: string;
  end: string;
}

export interface WorkingHours {
  open: string;
  close: string;
  breaks: readonly TimeRange[];
}

export interface ShopPolicy {
  timeZone: string;
  slotStepMinutes: number;
  minLeadMinutes: number;
  minCancelNoticeMinutes: number;
  holdTtlMinutes: number;
  onlineDiscountBps: number;
  bookingWindowDays: number;
  weekly: Partial<Record<string, WorkingHours>>;
}

export interface Service {
  id: string;
  name: string;
  durationMinutes: number;
  priceCents: Cents;
}

export interface Professional {
  id: string;
  name: string;
  serviceIds: readonly string[];
  weekdays: readonly number[];
}

/** Instantes sempre em ISO-8601 UTC. */
export interface Slot {
  startUtc: string;
  endUtc: string;
}

export interface Hold extends Slot {
  id: string;
  serviceId: string;
  professionalId: string;
  customerId: string;
  createdAtUtc: string;
  expiresAtUtc: string;
}

export type AppointmentStatus = 'confirmed' | 'cancelled';

export interface Appointment extends Slot {
  id: string;
  serviceId: string;
  serviceName: string;
  professionalId: string;
  professionalName: string;
  customerId: string;
  priceCents: Cents;
  status: AppointmentStatus;
  rescheduledFromId?: string;
}

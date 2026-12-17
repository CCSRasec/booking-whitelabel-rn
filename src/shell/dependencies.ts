import { BookingRepository } from '@/data/BookingRepository';
import type { BookingApi } from '@/data/BookingApi';
import { type Clock } from '@/domain';
import { type AppointmentsStore, createAppointmentsStore } from '@/stores/appointmentsStore';
import { type BookingStore, createBookingStore } from '@/stores/bookingStore';
import { type Customer, type SessionStore, createSessionStore } from '@/stores/sessionStore';

import type { Brand } from './theme';

export interface AppDependencies {
  brand: Brand;
  clock: Clock;
  booking: BookingStore;
  appointments: AppointmentsStore;
  session: SessionStore;
}

export interface BuildOptions {
  brand: Brand;
  api: BookingApi;
  clock: Clock;
  customer: Customer;
  newIdempotencyKey: () => string;
  retryDelayMs?: number;
}

export function buildDependencies(options: BuildOptions): AppDependencies {
  const repository = new BookingRepository(options.api, {
    customerId: options.customer.id,
    ...(options.retryDelayMs !== undefined ? { retryDelayMs: options.retryDelayMs } : {}),
  });
  return {
    brand: options.brand,
    clock: options.clock,
    booking: createBookingStore({
      repository,
      clock: options.clock,
      newIdempotencyKey: options.newIdempotencyKey,
    }),
    appointments: createAppointmentsStore(repository),
    session: createSessionStore(options.customer),
  };
}

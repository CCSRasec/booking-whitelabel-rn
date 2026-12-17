import { createStore } from 'zustand/vanilla';

import type { BookingFailure, BookingRepository } from '@/data/BookingRepository';
import type { Appointment } from '@/domain';

import { type Loadable, idle, loading } from './loadable';

export interface AppointmentsState {
  appointments: Loadable<Appointment[]>;
  cancellingId?: string;
  actionError?: BookingFailure;
  load(): Promise<void>;
  cancel(appointmentId: string): Promise<boolean>;
  upsert(appointment: Appointment): void;
  dismissError(): void;
}

export type AppointmentsStore = ReturnType<typeof createAppointmentsStore>;

export function createAppointmentsStore(repository: BookingRepository) {
  return createStore<AppointmentsState>()((set, get) => ({
    appointments: idle,

    async load() {
      set({ appointments: loading });
      const result = await repository.appointments();
      set({
        appointments: result.ok
          ? { status: 'success', data: result.value }
          : { status: 'error', error: result.error },
      });
    },

    async cancel(appointmentId) {
      if (get().cancellingId) return false;
      set({ cancellingId: appointmentId, actionError: undefined });
      const result = await repository.cancel(appointmentId);
      if (result.ok) {
        get().upsert(result.value);
        set({ cancellingId: undefined });
        return true;
      }
      set({ cancellingId: undefined, actionError: result.error });
      return false;
    },

    upsert(appointment) {
      const current = get().appointments;
      if (current.status !== 'success') return;
      const others = current.data.filter((a) => a.id !== appointment.id);
      const data = [...others, appointment].sort(
        (a, b) => Date.parse(a.startUtc) - Date.parse(b.startUtc),
      );
      set({ appointments: { status: 'success', data } });
    },

    dismissError() {
      set({ actionError: undefined });
    },
  }));
}

import { createStore } from 'zustand/vanilla';

import type { BookingFailure, BookingRepository } from '@/data/BookingRepository';
import {
  type Appointment,
  type Clock,
  type Hold,
  type LocalDate,
  type Professional,
  type Service,
  type Slot,
  isHoldActive,
} from '@/domain';

import { type Loadable, idle, loading } from './loadable';

export interface BookingDependencies {
  repository: BookingRepository;
  clock: Clock;
  newIdempotencyKey: () => string;
}

export type ConfirmState =
  | { status: 'idle' }
  | { status: 'confirming' }
  | { status: 'confirmed'; appointment: Appointment }
  | { status: 'error'; error: BookingFailure };

export interface BookingState {
  services: Loadable<Service[]>;
  professionals: Loadable<Professional[]>;
  slots: Loadable<Slot[]>;
  serviceId?: string;
  professionalId?: string;
  date?: LocalDate;
  rescheduleOf?: Appointment;
  holding: boolean;
  holdError?: BookingFailure;
  hold?: Hold;
  idempotencyKey?: string;
  confirm: ConfirmState;

  loadServices(): Promise<void>;
  startBooking(serviceId: string, rescheduleOf?: Appointment): Promise<void>;
  selectProfessional(professionalId: string): Promise<void>;
  selectDate(date: LocalDate): Promise<void>;
  reloadSlots(): Promise<void>;
  holdSlot(slot: Slot): Promise<boolean>;
  confirmHold(): Promise<void>;
  expireHold(): Promise<void>;
  releaseHold(): Promise<void>;
  reset(): void;
}

export type BookingStore = ReturnType<typeof createBookingStore>;

export function createBookingStore({ repository, clock, newIdempotencyKey }: BookingDependencies) {
  // Só a resposta da consulta mais recente de horários pode virar estado.
  let slotsRequest = 0;

  return createStore<BookingState>()((set, get) => ({
    services: idle,
    professionals: idle,
    slots: idle,
    holding: false,
    confirm: { status: 'idle' },

    async loadServices() {
      set({ services: loading });
      const result = await repository.services();
      set({
        services: result.ok
          ? { status: 'success', data: result.value }
          : { status: 'error', error: result.error },
      });
    },

    async startBooking(serviceId, rescheduleOf) {
      await get().releaseHold();
      slotsRequest += 1;
      set({
        serviceId,
        rescheduleOf,
        professionalId: undefined,
        professionals: loading,
        slots: idle,
        holdError: undefined,
        confirm: { status: 'idle' },
      });
      const result = await repository.professionals(serviceId);
      if (get().serviceId !== serviceId) return;
      set({
        professionals: result.ok
          ? { status: 'success', data: result.value }
          : { status: 'error', error: result.error },
      });
    },

    async selectProfessional(professionalId) {
      set({ professionalId, holdError: undefined });
      await get().reloadSlots();
    },

    async selectDate(date) {
      set({ date, holdError: undefined });
      await get().reloadSlots();
    },

    async reloadSlots() {
      const { serviceId, professionalId, date } = get();
      if (!serviceId || !professionalId || !date) return;
      const request = ++slotsRequest;
      set({ slots: loading });
      const result = await repository.availability(serviceId, professionalId, date);
      if (request !== slotsRequest) return;
      set({
        slots: result.ok
          ? { status: 'success', data: result.value }
          : { status: 'error', error: result.error },
      });
    },

    async holdSlot(slot) {
      const { serviceId, professionalId, holding } = get();
      if (!serviceId || !professionalId || holding) return false;
      await get().releaseHold();
      set({ holding: true, holdError: undefined });
      const result = await repository.hold(serviceId, professionalId, slot);
      if (result.ok) {
        set({
          holding: false,
          hold: result.value,
          idempotencyKey: newIdempotencyKey(),
          confirm: { status: 'idle' },
        });
        return true;
      }
      set({ holding: false, holdError: result.error });
      if (result.error.kind === 'conflict') await get().reloadSlots();
      return false;
    },

    async confirmHold() {
      const { hold, idempotencyKey, rescheduleOf, confirm } = get();
      if (
        !hold ||
        !idempotencyKey ||
        confirm.status === 'confirming' ||
        confirm.status === 'confirmed'
      ) {
        return;
      }
      if (!isHoldActive(hold, clock.now())) {
        await get().expireHold();
        return;
      }
      set({ confirm: { status: 'confirming' } });
      // A chave só muda com um novo hold: tentar de novo após erro de rede não duplica o agendamento.
      const result = await repository.confirm({
        hold,
        idempotencyKey,
        ...(rescheduleOf ? { replacesAppointmentId: rescheduleOf.id } : {}),
      });
      if (result.ok) {
        set({
          confirm: { status: 'confirmed', appointment: result.value },
          hold: undefined,
          idempotencyKey: undefined,
        });
        return;
      }
      const ended = result.error.kind === 'hold_expired' || result.error.kind === 'conflict';
      set({
        confirm: { status: 'error', error: result.error },
        ...(ended ? { hold: undefined, idempotencyKey: undefined } : {}),
      });
      if (ended) await get().reloadSlots();
    },

    async expireHold() {
      if (!get().hold) return;
      set({
        hold: undefined,
        idempotencyKey: undefined,
        confirm: { status: 'error', error: { kind: 'hold_expired' } },
      });
      await get().reloadSlots();
    },

    async releaseHold() {
      const { hold } = get();
      if (!hold) return;
      set({ hold: undefined, idempotencyKey: undefined });
      await repository.release(hold.id);
    },

    reset() {
      slotsRequest += 1;
      set({
        professionals: idle,
        slots: idle,
        serviceId: undefined,
        professionalId: undefined,
        date: undefined,
        rescheduleOf: undefined,
        holding: false,
        holdError: undefined,
        hold: undefined,
        idempotencyKey: undefined,
        confirm: { status: 'idle' },
      });
    },
  }));
}

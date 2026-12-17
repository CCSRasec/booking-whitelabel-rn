import type { Brand } from '../../brands/brand.ts';
import { BookingRepository } from '@/data/BookingRepository';
import { SimulatedBookingApi, type SimulatedBookingApiOptions } from '@/data/SimulatedBookingApi';
import {
  type Appointment,
  type Professional,
  type Service,
  type ShopPolicy,
  fixedClock,
} from '@/domain';

/** Terça, 10/03/2026, 09:00 em São Paulo (UTC−3). */
export const NOW = '2026-03-10T12:00:00.000Z';
export const TOMORROW = '2026-03-11';

export const shop: ShopPolicy = {
  timeZone: 'America/Sao_Paulo',
  slotStepMinutes: 15,
  minLeadMinutes: 30,
  minCancelNoticeMinutes: 120,
  holdTtlMinutes: 5,
  onlineDiscountBps: 500,
  bookingWindowDays: 7,
  weekly: {
    '1': { open: '09:00', close: '18:00', breaks: [{ start: '12:00', end: '13:00' }] },
    '2': { open: '09:00', close: '18:00', breaks: [{ start: '12:00', end: '13:00' }] },
    '3': { open: '09:00', close: '18:00', breaks: [{ start: '12:00', end: '13:00' }] },
    '4': { open: '09:00', close: '18:00', breaks: [{ start: '12:00', end: '13:00' }] },
    '5': { open: '09:00', close: '18:00', breaks: [{ start: '12:00', end: '13:00' }] },
    '6': { open: '09:00', close: '12:00', breaks: [] },
  },
};

export const haircut: Service = {
  id: 'corte',
  name: 'Corte',
  durationMinutes: 30,
  priceCents: 4500,
};
export const combo: Service = {
  id: 'combo',
  name: 'Corte + barba',
  durationMinutes: 60,
  priceCents: 7499,
};
export const services = [haircut, combo];

export const ana: Professional = {
  id: 'ana',
  name: 'Ana',
  serviceIds: ['corte', 'combo'],
  weekdays: [1, 2, 3, 4, 5, 6],
};
export const bruno: Professional = {
  id: 'bruno',
  name: 'Bruno',
  serviceIds: ['corte'],
  weekdays: [3],
};
export const professionals = [ana, bruno];

export const CUSTOMER = { id: 'customer-1', name: 'Maria' };

export const testBrand: Brand = {
  id: 'teste',
  displayName: 'Loja Teste',
  scheme: 'lojateste',
  ios: { bundleIdentifier: 'dev.ccsrasec.booking.teste' },
  android: { package: 'dev.ccsrasec.booking.teste' },
  colors: {
    primary: '#112233',
    onPrimary: '#FFFFFF',
    background: '#F0F0F0',
    surface: '#FFFFFF',
    text: '#000000',
    muted: '#666666',
    danger: '#AA0000',
    success: '#00AA00',
  },
  shop,
  catalog: {
    services,
    professionals: professionals.map((p) => ({
      ...p,
      serviceIds: [...p.serviceIds],
      weekdays: [...p.weekdays],
    })),
  },
};

export function appointment(overrides: Partial<Appointment> = {}): Appointment {
  return {
    id: 'appt-1',
    serviceId: haircut.id,
    serviceName: haircut.name,
    professionalId: ana.id,
    professionalName: ana.name,
    customerId: CUSTOMER.id,
    startUtc: '2026-03-11T13:00:00.000Z',
    endUtc: '2026-03-11T13:30:00.000Z',
    priceCents: 4275,
    status: 'confirmed',
    ...overrides,
  };
}

export function sequentialIds(prefix = 'id') {
  let n = 0;
  return () => `${prefix}-${++n}`;
}

export function makeApi(overrides: Partial<SimulatedBookingApiOptions> = {}) {
  const clock = fixedClock(NOW);
  const api = new SimulatedBookingApi({
    shop,
    services,
    professionals,
    clock,
    random: () => 0.5,
    newId: sequentialIds('sim'),
    delay: () => Promise.resolve(),
    ...overrides,
  });
  return { api, clock };
}

export function makeRepository(overrides: Partial<SimulatedBookingApiOptions> = {}) {
  const { api, clock } = makeApi(overrides);
  const repository = new BookingRepository(api, {
    customerId: CUSTOMER.id,
    delay: () => Promise.resolve(),
  });
  return { api, clock, repository };
}

/** Sequência fixa de sorteios; repete o último valor quando acaba. */
export function scriptedRandom(values: number[]) {
  let i = 0;
  return () => values[Math.min(i++, values.length - 1)] ?? 0.5;
}

import { type BookingApi, BookingApiError } from '@/data/BookingApi';
import { BookingRepository } from '@/data/BookingRepository';
import { type Slot, fixedClock } from '@/domain';
import { createBookingStore } from '@/stores/bookingStore';

import {
  CUSTOMER,
  NOW,
  TOMORROW,
  ana,
  appointment,
  haircut,
  makeApi,
  scriptedRandom,
  sequentialIds,
} from '../support/fixtures';

type ApiOverrides = Parameters<typeof makeApi>[0];

function setup(overrides: ApiOverrides = {}) {
  const { api, clock } = makeApi(overrides);
  const repository = new BookingRepository(api, { customerId: CUSTOMER.id, delay: async () => {} });
  const store = createBookingStore({ repository, clock, newIdempotencyKey: sequentialIds('key') });
  return { api, clock, store };
}

const SLOT: Slot = { startUtc: '2026-03-11T13:00:00.000Z', endUtc: '2026-03-11T13:30:00.000Z' };

async function pickSlot(store: ReturnType<typeof setup>['store']) {
  await store.getState().startBooking(haircut.id);
  await store.getState().selectProfessional(ana.id);
  await store.getState().selectDate(TOMORROW);
  return store.getState().holdSlot(SLOT);
}

describe('bookingStore', () => {
  it('carrega serviços com loading → success', async () => {
    const { store } = setup();
    const pending = store.getState().loadServices();
    expect(store.getState().services.status).toBe('loading');
    await pending;
    expect(store.getState().services).toMatchObject({ status: 'success' });
  });

  it('erro ao carregar serviços vira estado de erro', async () => {
    const { store } = setup({ config: { failureRate: 1 }, random: () => 0 });
    await store.getState().loadServices();
    expect(store.getState().services).toEqual({ status: 'error', error: { kind: 'offline' } });
  });

  it('serviço → profissional → dia carrega horários', async () => {
    const { store } = setup();
    await store.getState().startBooking(haircut.id);
    expect(store.getState().professionals).toMatchObject({ status: 'success' });
    await store.getState().selectProfessional(ana.id);
    expect(store.getState().slots.status).toBe('idle');
    await store.getState().selectDate(TOMORROW);
    const slots = store.getState().slots;
    expect(slots.status === 'success' && slots.data[0]).toEqual({
      startUtc: '2026-03-11T12:00:00.000Z',
      endUtc: '2026-03-11T12:30:00.000Z',
    });
  });

  it('descarta resposta de horários obsoleta quando o dia muda no meio', async () => {
    const { api, store } = setup();
    await store.getState().startBooking(haircut.id);
    await store.getState().selectProfessional(ana.id);

    const original = api.getAvailability.bind(api);
    let releaseSlow!: () => void;
    const gate = new Promise<void>((resolve) => (releaseSlow = resolve));
    api.getAvailability = async (query) => {
      if (query.date === TOMORROW) await gate;
      return original(query);
    };

    const slow = store.getState().selectDate(TOMORROW);
    await store.getState().selectDate('2026-03-15');
    releaseSlow();
    await slow;
    expect(store.getState().date).toBe('2026-03-15');
    expect(store.getState().slots).toEqual({ status: 'success', data: [] });
  });

  it('hold gera uma chave de idempotência nova', async () => {
    const { store } = setup();
    expect(await pickSlot(store)).toBe(true);
    expect(store.getState().hold?.startUtc).toBe(SLOT.startUtc);
    expect(store.getState().idempotencyKey).toBe('key-1');
  });

  it('conflito no hold mostra erro e recarrega horários sem o ocupado', async () => {
    // Dois sorteios por chamada (profissionais, horários); no hold o 6º decide o concorrente.
    const { store } = setup({
      config: { competitorRate: 0.5 },
      random: scriptedRandom([0.9, 0.9, 0.9, 0.9, 0.9, 0.1, 0.9]),
    });
    expect(await pickSlot(store)).toBe(false);
    const state = store.getState();
    expect(state.holdError).toEqual({ kind: 'conflict' });
    expect(state.hold).toBeUndefined();
    expect(
      state.slots.status === 'success' && state.slots.data.map((s) => s.startUtc),
    ).not.toContain(SLOT.startUtc);
  });

  it('erro de rede na confirmação mantém o hold e a mesma chave para tentar de novo', async () => {
    const { api, store } = setup();
    await pickSlot(store);
    const keys: string[] = [];
    const original = api.confirmHold.bind(api);
    let fail = true;
    api.confirmHold = async (request) => {
      keys.push(request.idempotencyKey);
      if (fail) throw new BookingApiError('network', 'x');
      return original(request);
    };
    await store.getState().confirmHold();
    expect(store.getState().confirm).toEqual({ status: 'error', error: { kind: 'offline' } });
    expect(store.getState().hold).toBeDefined();

    fail = false;
    await store.getState().confirmHold();
    expect(store.getState().confirm.status).toBe('confirmed');
    expect(new Set(keys)).toEqual(new Set(['key-1']));
    expect(store.getState().hold).toBeUndefined();
  });

  it('hold vencido no relógio local nem chama o servidor', async () => {
    const { api, clock, store } = setup();
    await pickSlot(store);
    const spy = jest.spyOn(api, 'confirmHold');
    clock.advance(5 * 60_000);
    await store.getState().confirmHold();
    expect(spy).not.toHaveBeenCalled();
    expect(store.getState().confirm).toEqual({ status: 'error', error: { kind: 'hold_expired' } });
    expect(store.getState().hold).toBeUndefined();
  });

  it('expiração vinda do servidor encerra o hold e recarrega a agenda', async () => {
    const { api, store } = setup();
    await pickSlot(store);
    jest.spyOn(api, 'confirmHold').mockRejectedValue(new BookingApiError('hold_expired', 'x'));
    const reload = jest.spyOn(api, 'getAvailability');
    await store.getState().confirmHold();
    expect(store.getState().hold).toBeUndefined();
    expect(store.getState().idempotencyKey).toBeUndefined();
    expect(reload).toHaveBeenCalled();
  });

  it('confirmação dupla enquanto confirma é ignorada', async () => {
    const { api, store } = setup();
    await pickSlot(store);
    const spy = jest.spyOn(api, 'confirmHold');
    await Promise.all([store.getState().confirmHold(), store.getState().confirmHold()]);
    expect(spy).toHaveBeenCalledTimes(1);
    await store.getState().confirmHold();
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it('remarcação envia o agendamento original', async () => {
    const { api, store } = setup({
      initialAppointments: [
        appointment({
          id: 'orig',
          startUtc: '2026-03-12T13:00:00.000Z',
          endUtc: '2026-03-12T13:30:00.000Z',
        }),
      ],
    });
    const spy = jest.spyOn(api, 'confirmHold');
    const original = (await api.listAppointments(CUSTOMER.id))[0]!;
    await store.getState().startBooking(haircut.id, original);
    await store.getState().selectProfessional(ana.id);
    await store.getState().selectDate(TOMORROW);
    await store.getState().holdSlot(SLOT);
    await store.getState().confirmHold();
    expect(spy.mock.calls[0]?.[0].replacesAppointmentId).toBe('orig');
    expect(store.getState().confirm.status).toBe('confirmed');
  });

  it('expireHold e releaseHold devolvem o horário', async () => {
    const { api, store } = setup();
    await pickSlot(store);
    const release = jest.spyOn(api, 'releaseHold');
    await store.getState().releaseHold();
    expect(release).toHaveBeenCalledTimes(1);
    expect(store.getState().hold).toBeUndefined();

    await store.getState().holdSlot(SLOT);
    await store.getState().expireHold();
    expect(store.getState().confirm).toEqual({ status: 'error', error: { kind: 'hold_expired' } });
    await store.getState().expireHold();
    expect(release).toHaveBeenCalledTimes(1);
  });

  it('reset limpa a jornada e ignora respostas pendentes', async () => {
    const { store } = setup();
    await pickSlot(store);
    store.getState().reset();
    expect(store.getState()).toMatchObject({
      serviceId: undefined,
      hold: undefined,
      slots: { status: 'idle' },
    });
  });

  it('sem seleção completa não busca horários nem reserva', async () => {
    const api = { getAvailability: jest.fn(), createHold: jest.fn() } as unknown as BookingApi;
    const store = createBookingStore({
      repository: new BookingRepository(api, { customerId: 'c' }),
      clock: fixedClock(NOW),
      newIdempotencyKey: () => 'k',
    });
    await store.getState().reloadSlots();
    expect(await store.getState().holdSlot(SLOT)).toBe(false);
    expect(api.getAvailability).not.toHaveBeenCalled();
    expect(api.createHold).not.toHaveBeenCalled();
  });
});

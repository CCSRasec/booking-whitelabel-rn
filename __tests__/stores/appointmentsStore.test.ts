import { BookingRepository } from '@/data/BookingRepository';
import { createAppointmentsStore } from '@/stores/appointmentsStore';

import { CUSTOMER, appointment, makeApi } from '../support/fixtures';

function setup(overrides: Parameters<typeof makeApi>[0] = {}) {
  const { api } = makeApi(overrides);
  const store = createAppointmentsStore(new BookingRepository(api, { customerId: CUSTOMER.id }));
  return { api, store };
}

const later = appointment({
  id: 'later',
  startUtc: '2026-03-12T13:00:00.000Z',
  endUtc: '2026-03-12T13:30:00.000Z',
});
const soon = appointment({
  id: 'soon',
  startUtc: '2026-03-10T13:00:00.000Z',
  endUtc: '2026-03-10T13:30:00.000Z',
});

describe('appointmentsStore', () => {
  it('carrega em ordem cronológica', async () => {
    const { store } = setup({ initialAppointments: [later, soon] });
    await store.getState().load();
    const state = store.getState().appointments;
    expect(state.status === 'success' && state.data.map((a) => a.id)).toEqual(['soon', 'later']);
  });

  it('erro ao carregar', async () => {
    const { store } = setup({ config: { failureRate: 1 }, random: () => 0 });
    await store.getState().load();
    expect(store.getState().appointments).toEqual({ status: 'error', error: { kind: 'offline' } });
  });

  it('cancela e atualiza o item', async () => {
    const { store } = setup({ initialAppointments: [later] });
    await store.getState().load();
    expect(await store.getState().cancel('later')).toBe(true);
    const state = store.getState().appointments;
    expect(state.status === 'success' && state.data[0]?.status).toBe('cancelled');
    expect(store.getState().cancellingId).toBeUndefined();
  });

  it('cancelamento fora do prazo mostra motivo e não altera a lista', async () => {
    const { store } = setup({ initialAppointments: [soon] });
    await store.getState().load();
    expect(await store.getState().cancel('soon')).toBe(false);
    expect(store.getState().actionError).toEqual({
      kind: 'not_allowed',
      reason: 'notice_too_short',
    });
    const state = store.getState().appointments;
    expect(state.status === 'success' && state.data[0]?.status).toBe('confirmed');
    store.getState().dismissError();
    expect(store.getState().actionError).toBeUndefined();
  });

  it('ignora segundo cancelamento enquanto o primeiro está em andamento', async () => {
    const { api, store } = setup({ initialAppointments: [later] });
    await store.getState().load();
    const spy = jest.spyOn(api, 'cancelAppointment');
    await Promise.all([store.getState().cancel('later'), store.getState().cancel('later')]);
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it('upsert insere ordenado e não faz nada antes de carregar', async () => {
    const { store } = setup();
    store.getState().upsert(later);
    expect(store.getState().appointments.status).toBe('idle');
    await store.getState().load();
    store.getState().upsert(later);
    store.getState().upsert(soon);
    const state = store.getState().appointments;
    expect(state.status === 'success' && state.data.map((a) => a.id)).toEqual(['soon', 'later']);
  });
});

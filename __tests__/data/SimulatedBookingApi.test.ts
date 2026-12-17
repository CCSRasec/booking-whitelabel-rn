import { BookingApiError } from '@/data/BookingApi';
import { SimulatedBookingApi } from '@/data/SimulatedBookingApi';
import { fixedClock } from '@/domain';

import {
  CUSTOMER,
  NOW,
  TOMORROW,
  ana,
  appointment,
  bruno,
  haircut,
  makeApi,
  professionals,
  scriptedRandom,
  services,
  shop,
} from '../support/fixtures';

const SLOT_10H = '2026-03-11T13:00:00.000Z';

async function holdAt(api: SimulatedBookingApi, startUtc = SLOT_10H, customerId = CUSTOMER.id) {
  return api.createHold({ serviceId: haircut.id, professionalId: ana.id, startUtc, customerId });
}

const codeOf = async (promise: Promise<unknown>) => {
  try {
    await promise;
  } catch (error) {
    return (error as BookingApiError).code;
  }
  throw new Error('esperava erro');
};

describe('SimulatedBookingApi', () => {
  it('lista serviços e só os profissionais que fazem o serviço', async () => {
    const { api } = makeApi();
    expect(await api.listServices()).toHaveLength(2);
    expect((await api.listProfessionals('combo')).map((p) => p.id)).toEqual([ana.id]);
    expect(await codeOf(api.listProfessionals('nada'))).toBe('not_found');
  });

  it('hold tira o horário da disponibilidade e expira no TTL da loja', async () => {
    const { api, clock } = makeApi();
    const hold = await holdAt(api);
    expect(hold.expiresAtUtc).toBe('2026-03-10T12:05:00.000Z');

    const query = { serviceId: haircut.id, professionalId: ana.id, date: TOMORROW };
    expect((await api.getAvailability(query)).map((s) => s.startUtc)).not.toContain(SLOT_10H);
    clock.advance(5 * 60_000);
    expect((await api.getAvailability(query)).map((s) => s.startUtc)).toContain(SLOT_10H);
  });

  it('horário já reservado por outro cliente gera conflito', async () => {
    const { api } = makeApi();
    await holdAt(api, SLOT_10H, 'outra-pessoa');
    expect(await codeOf(holdAt(api))).toBe('slot_taken');
  });

  it('horário fora da grade (antecedência, intervalo) é recusado', async () => {
    const { api } = makeApi();
    expect(await codeOf(holdAt(api, '2026-03-11T15:00:00.000Z'))).toBe('slot_taken');
    expect(await codeOf(holdAt(api, '2026-03-10T12:15:00.000Z'))).toBe('slot_taken');
  });

  it('novo hold do mesmo cliente libera o anterior', async () => {
    const { api } = makeApi();
    await holdAt(api);
    await holdAt(api, '2026-03-11T14:00:00.000Z');
    const free = await api.getAvailability({
      serviceId: haircut.id,
      professionalId: ana.id,
      date: TOMORROW,
    });
    expect(free.map((s) => s.startUtc)).toContain(SLOT_10H);
  });

  it('concorrente simulado pega o horário: conflito e o horário some da agenda', async () => {
    const { api } = makeApi({
      config: { competitorRate: 0.3 },
      random: scriptedRandom([0.9, 0.1]),
    });
    expect(await codeOf(holdAt(api))).toBe('slot_taken');
    const free = await api.getAvailability({
      serviceId: haircut.id,
      professionalId: ana.id,
      date: TOMORROW,
    });
    expect(free.map((s) => s.startUtc)).not.toContain(SLOT_10H);
  });

  it('confirma com preço final em centavos e desconto da loja', async () => {
    const { api } = makeApi();
    const hold = await holdAt(api);
    const appt = await api.confirmHold({
      holdId: hold.id,
      customerId: CUSTOMER.id,
      idempotencyKey: 'k1',
    });
    expect(appt).toMatchObject({
      status: 'confirmed',
      priceCents: 4275,
      startUtc: SLOT_10H,
      professionalName: 'Ana',
    });
    expect(await api.listAppointments(CUSTOMER.id)).toHaveLength(1);
  });

  it('mesma chave de idempotência devolve o mesmo agendamento, sem duplicar', async () => {
    const { api } = makeApi();
    const hold = await holdAt(api);
    const request = { holdId: hold.id, customerId: CUSTOMER.id, idempotencyKey: 'k1' };
    const first = await api.confirmHold(request);
    const second = await api.confirmHold(request);
    expect(second.id).toBe(first.id);
    expect(await api.listAppointments(CUSTOMER.id)).toHaveLength(1);
  });

  it('chave reutilizada com outro hold é recusada', async () => {
    const { api } = makeApi();
    const hold = await holdAt(api);
    await api.confirmHold({ holdId: hold.id, customerId: CUSTOMER.id, idempotencyKey: 'k1' });
    const other = await holdAt(api, '2026-03-11T14:00:00.000Z');
    expect(
      await codeOf(
        api.confirmHold({ holdId: other.id, customerId: CUSTOMER.id, idempotencyKey: 'k1' }),
      ),
    ).toBe('invalid_request');
  });

  it('hold expirado, inexistente ou de outro cliente não confirma', async () => {
    const { api, clock } = makeApi();
    const hold = await holdAt(api);
    expect(
      await codeOf(
        api.confirmHold({ holdId: hold.id, customerId: 'intruso', idempotencyKey: 'a' }),
      ),
    ).toBe('hold_expired');

    const again = await holdAt(api);
    clock.advance(5 * 60_000);
    expect(
      await codeOf(
        api.confirmHold({ holdId: again.id, customerId: CUSTOMER.id, idempotencyKey: 'b' }),
      ),
    ).toBe('hold_expired');
  });

  it('falha antes de processar não muda nada; resposta perdida já aplicou a operação', async () => {
    const before = makeApi({ config: { failureRate: 0.5 }, random: scriptedRandom([0.1]) });
    expect(await codeOf(holdAt(before.api))).toBe('network');

    const lost = makeApi({
      config: { lostResponseRate: 0.5 },
      random: scriptedRandom([0.9, 0.9, 0.9, 0.9, 0.1, 0.9]),
    });
    const hold = await holdAt(lost.api);
    const request = { holdId: hold.id, customerId: CUSTOMER.id, idempotencyKey: 'k' };
    expect(await codeOf(lost.api.confirmHold(request))).toBe('network');
    const retried = await lost.api.confirmHold(request);
    expect(retried.status).toBe('confirmed');
    expect(await lost.api.listAppointments(CUSTOMER.id)).toHaveLength(1);
  });

  it('remarcação cancela o original só quando confirma o novo', async () => {
    const original = appointment({ id: 'orig' });
    const { api } = makeApi({ initialAppointments: [original] });
    const hold = await holdAt(api, '2026-03-11T17:00:00.000Z');
    const created = await api.confirmHold({
      holdId: hold.id,
      customerId: CUSTOMER.id,
      idempotencyKey: 'r1',
      replacesAppointmentId: 'orig',
    });
    expect(created.rescheduledFromId).toBe('orig');
    const all = await api.listAppointments(CUSTOMER.id);
    expect(all.find((a) => a.id === 'orig')?.status).toBe('cancelled');
  });

  it('remarcação fora do prazo é recusada e mantém o original', async () => {
    const original = appointment({
      id: 'orig',
      startUtc: '2026-03-10T13:00:00.000Z',
      endUtc: '2026-03-10T13:30:00.000Z',
    });
    const { api } = makeApi({ initialAppointments: [original] });
    const hold = await holdAt(api);
    expect(
      await codeOf(
        api.confirmHold({
          holdId: hold.id,
          customerId: CUSTOMER.id,
          idempotencyKey: 'r',
          replacesAppointmentId: 'orig',
        }),
      ),
    ).toBe('policy_violation');
    expect((await api.listAppointments(CUSTOMER.id))[0]?.status).toBe('confirmed');
  });

  it('cancelamento respeita antecedência e dono', async () => {
    const soon = appointment({
      id: 'soon',
      startUtc: '2026-03-10T13:30:00.000Z',
      endUtc: '2026-03-10T14:00:00.000Z',
    });
    const { api } = makeApi({ initialAppointments: [appointment(), soon] });
    expect(await codeOf(api.cancelAppointment('soon', CUSTOMER.id))).toBe('policy_violation');
    expect(await codeOf(api.cancelAppointment('appt-1', 'outra-pessoa'))).toBe('not_found');
    expect((await api.cancelAppointment('appt-1', CUSTOMER.id)).status).toBe('cancelled');
  });

  it('libera hold só do próprio cliente', async () => {
    const { api } = makeApi();
    const hold = await holdAt(api);
    await api.releaseHold(hold.id, 'outra-pessoa');
    expect(await codeOf(holdAt(api, SLOT_10H, 'outra-pessoa'))).toBe('slot_taken');
    await api.releaseHold(hold.id, CUSTOMER.id);
    await expect(holdAt(api, SLOT_10H, 'outra-pessoa')).resolves.toBeDefined();
  });

  it('defaults: latência real, ids e sorteio próprios', async () => {
    jest.useFakeTimers();
    const api = new SimulatedBookingApi({
      shop,
      services,
      professionals: [ana, bruno],
      clock: fixedClock(NOW),
      config: { latencyMs: 300 },
    });
    const pending = api.listServices();
    await jest.advanceTimersByTimeAsync(300);
    await expect(pending).resolves.toHaveLength(2);
    jest.useRealTimers();
    expect(professionals).toHaveLength(2);
  });
});

import type { BookingApi } from '@/data/BookingApi';
import { BookingApiError } from '@/data/BookingApi';
import { BookingRepository, toFailure } from '@/data/BookingRepository';

import {
  CUSTOMER,
  TOMORROW,
  ana,
  haircut,
  makeRepository,
  scriptedRandom,
} from '../support/fixtures';

describe('toFailure', () => {
  it.each([
    ['network', { kind: 'offline' }],
    ['slot_taken', { kind: 'conflict' }],
    ['hold_expired', { kind: 'hold_expired' }],
    ['not_found', { kind: 'unknown' }],
    ['invalid_request', { kind: 'unknown' }],
  ] as const)('%s → %o', (code, expected) => {
    expect(toFailure(new BookingApiError(code, 'x'))).toEqual(expected);
  });

  it('policy_violation leva o motivo; erro qualquer vira unknown', () => {
    expect(toFailure(new BookingApiError('policy_violation', 'notice_too_short'))).toEqual({
      kind: 'not_allowed',
      reason: 'notice_too_short',
    });
    expect(toFailure(new Error('boom'))).toEqual({ kind: 'unknown' });
  });
});

describe('BookingRepository', () => {
  const slot = { startUtc: '2026-03-11T13:00:00.000Z', endUtc: '2026-03-11T13:30:00.000Z' };

  it('fluxo feliz: disponibilidade → hold → confirmação', async () => {
    const { repository } = makeRepository();
    const slots = await repository.availability(haircut.id, ana.id, TOMORROW);
    expect(slots.ok && slots.value.length).toBeGreaterThan(0);
    const hold = await repository.hold(haircut.id, ana.id, slot);
    if (!hold.ok) throw new Error('hold falhou');
    const confirmed = await repository.confirm({ hold: hold.value, idempotencyKey: 'k' });
    expect(confirmed.ok).toBe(true);
    expect(repository.customerId).toBe(CUSTOMER.id);
  });

  it('confirmação com resposta perdida é repetida com a mesma chave e não duplica', async () => {
    // Sorteios: hold (falha, concorrente, perdida) → confirmação 1 (falha, perdida: sim) → confirmação 2.
    const confirmHold = jest.fn();
    const { api, repository } = makeRepository({
      config: { lostResponseRate: 0.5 },
      random: scriptedRandom([0.9, 0.9, 0.9, 0.9, 0.1, 0.9]),
    });
    const original = api.confirmHold.bind(api);
    api.confirmHold = (request) => {
      confirmHold(request.idempotencyKey);
      return original(request);
    };
    const hold = await repository.hold(haircut.id, ana.id, slot);
    if (!hold.ok) throw new Error('hold falhou');
    const confirmed = await repository.confirm({ hold: hold.value, idempotencyKey: 'k' });
    expect(confirmed.ok).toBe(true);
    const list = await repository.appointments();
    expect(list.ok && list.value).toHaveLength(1);
    expect(confirmHold.mock.calls).toEqual([['k'], ['k']]);
  });

  it('desiste depois das tentativas extras', async () => {
    const api = { confirmHold: jest.fn().mockRejectedValue(new BookingApiError('network', 'x')) };
    const delay = jest.fn().mockResolvedValue(undefined);
    const repository = new BookingRepository(api as unknown as BookingApi, {
      customerId: CUSTOMER.id,
      confirmRetries: 2,
      retryDelayMs: 100,
      delay,
    });
    const hold = { id: 'h' } as never;
    const result = await repository.confirm({
      hold,
      idempotencyKey: 'k',
      replacesAppointmentId: 'old',
    });
    expect(result).toEqual({ ok: false, error: { kind: 'offline' } });
    expect(api.confirmHold).toHaveBeenCalledTimes(3);
    expect(
      api.confirmHold.mock.calls.every(
        ([req]) => req.idempotencyKey === 'k' && req.replacesAppointmentId === 'old',
      ),
    ).toBe(true);
    expect(delay.mock.calls.map(([ms]) => ms)).toEqual([100, 200]);
  });

  it('não repete conflito nem expiração', async () => {
    const api = {
      confirmHold: jest.fn().mockRejectedValue(new BookingApiError('slot_taken', 'x')),
    };
    const repository = new BookingRepository(api as unknown as BookingApi, {
      customerId: 'c',
      delay: async () => {},
    });
    const result = await repository.confirm({ hold: { id: 'h' } as never, idempotencyKey: 'k' });
    expect(result).toEqual({ ok: false, error: { kind: 'conflict' } });
    expect(api.confirmHold).toHaveBeenCalledTimes(1);
  });

  it('liberar hold é melhor esforço: erro não propaga', async () => {
    const api = { releaseHold: jest.fn().mockRejectedValue(new BookingApiError('network', 'x')) };
    const repository = new BookingRepository(api as unknown as BookingApi, { customerId: 'c' });
    await expect(repository.release('h')).resolves.toBeUndefined();
  });

  it('serviços, profissionais e cancelamento passam pelo mesmo tratamento de erro', async () => {
    const { repository } = makeRepository({ config: { failureRate: 1 }, random: () => 0 });
    expect(await repository.services()).toEqual({ ok: false, error: { kind: 'offline' } });
    expect(await repository.professionals(haircut.id)).toEqual({
      ok: false,
      error: { kind: 'offline' },
    });
    expect(await repository.cancel('x')).toEqual({ ok: false, error: { kind: 'offline' } });
  });
});

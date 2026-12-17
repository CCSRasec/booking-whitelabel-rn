import {
  evaluateChange,
  fixedClock,
  formatCountdown,
  holdExpiry,
  holdRemainingSeconds,
  isHoldActive,
} from '@/domain';

import { NOW, appointment, shop } from '../support/fixtures';

describe('reserva provisória', () => {
  it('expira exatamente no instante de expiração', () => {
    const clock = fixedClock(NOW);
    const hold = { expiresAtUtc: holdExpiry(clock.now(), 5) };
    expect(hold.expiresAtUtc).toBe('2026-03-10T12:05:00.000Z');
    clock.advance(5 * 60_000 - 1);
    expect(isHoldActive(hold, clock.now())).toBe(true);
    expect(holdRemainingSeconds(hold, clock.now())).toBe(1);
    clock.advance(1);
    expect(isHoldActive(hold, clock.now())).toBe(false);
    expect(holdRemainingSeconds(hold, clock.now())).toBe(0);
  });

  it('formata a contagem regressiva', () => {
    expect(formatCountdown(300)).toBe('5:00');
    expect(formatCountdown(61)).toBe('1:01');
    expect(formatCountdown(0)).toBe('0:00');
  });

  it('fixedClock rejeita instante inválido e aceita set', () => {
    expect(() => fixedClock('ontem')).toThrow();
    const clock = fixedClock(NOW);
    clock.set('2026-01-01T00:00:00.000Z');
    expect(clock.now().toISOString()).toBe('2026-01-01T00:00:00.000Z');
  });
});

describe('evaluateChange (cancelar/remarcar)', () => {
  const start = Date.parse('2026-03-11T13:00:00.000Z');
  const at = (minutesBefore: number) => new Date(start - minutesBefore * 60_000);

  it('permite com antecedência igual ou maior que a mínima', () => {
    expect(evaluateChange(appointment(), at(121), shop)).toEqual({ allowed: true });
    expect(evaluateChange(appointment(), at(120), shop)).toEqual({ allowed: true });
  });

  it('bloqueia com antecedência menor', () => {
    expect(evaluateChange(appointment(), at(119), shop)).toEqual({
      allowed: false,
      reason: 'notice_too_short',
    });
  });

  it('bloqueia depois que começou e se já cancelado', () => {
    expect(evaluateChange(appointment(), at(0), shop)).toEqual({
      allowed: false,
      reason: 'already_started',
    });
    expect(evaluateChange(appointment({ status: 'cancelled' }), at(500), shop)).toEqual({
      allowed: false,
      reason: 'already_cancelled',
    });
  });
});

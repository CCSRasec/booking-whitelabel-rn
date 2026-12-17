import {
  addDays,
  formatTimeInZone,
  localDateOf,
  parseLocalDate,
  upcomingDates,
  wallTimeToUtcMs,
  weekdayOf,
} from '@/domain';

describe('calendário da loja', () => {
  it('converte horário de parede em UTC no fuso da loja', () => {
    expect(
      new Date(wallTimeToUtcMs('2026-03-11', '09:00', 'America/Sao_Paulo')).toISOString(),
    ).toBe('2026-03-11T12:00:00.000Z');
    expect(new Date(wallTimeToUtcMs('2026-03-11', '09:00', 'America/Manaus')).toISOString()).toBe(
      '2026-03-11T13:00:00.000Z',
    );
  });

  it('respeita horário de verão (Nova York muda em 08/03/2026)', () => {
    const before = wallTimeToUtcMs('2026-03-07', '09:00', 'America/New_York');
    const after = wallTimeToUtcMs('2026-03-09', '09:00', 'America/New_York');
    expect(new Date(before).toISOString()).toBe('2026-03-07T14:00:00.000Z');
    expect(new Date(after).toISOString()).toBe('2026-03-09T13:00:00.000Z');
  });

  it('o dia local é o da loja: 23:30 em São Paulo já é amanhã em UTC', () => {
    const instant = Date.parse('2026-03-11T02:30:00.000Z');
    expect(localDateOf(instant, 'America/Sao_Paulo')).toBe('2026-03-10');
    expect(localDateOf(instant, 'UTC')).toBe('2026-03-11');
  });

  it('próximas datas partem de hoje no fuso da loja', () => {
    const now = new Date('2026-03-11T02:30:00.000Z');
    expect(upcomingDates(now, 'America/Sao_Paulo', 3)).toEqual([
      '2026-03-10',
      '2026-03-11',
      '2026-03-12',
    ]);
  });

  it('dia da semana, soma de dias e virada de mês/ano', () => {
    expect(weekdayOf('2026-03-10')).toBe(2);
    expect(weekdayOf('2026-03-15')).toBe(0);
    expect(addDays('2026-02-28', 1)).toBe('2026-03-01');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
  });

  it('formata a hora no fuso pedido', () => {
    expect(formatTimeInZone('2026-03-11T12:15:00.000Z', 'America/Sao_Paulo')).toBe('09:15');
  });

  it('rejeita datas e horários inválidos', () => {
    expect(() => parseLocalDate('2026-02-30')).toThrow(RangeError);
    expect(() => parseLocalDate('11/03/2026')).toThrow(RangeError);
    expect(() => wallTimeToUtcMs('2026-03-11', '24:00', 'UTC')).toThrow(RangeError);
  });
});

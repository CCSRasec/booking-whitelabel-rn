import { busyIntervalsFor, computeAvailableSlots, formatTimeInZone, overlaps } from '@/domain';
import type { Hold, ShopPolicy } from '@/domain';

import { NOW, TOMORROW, ana, appointment, bruno, combo, haircut, shop } from '../support/fixtures';

const times = (slots: { startUtc: string }[], tz = shop.timeZone) =>
  slots.map((s) => formatTimeInZone(s.startUtc, tz));

const base = { service: haircut, professional: ana, shop, busy: [], now: new Date(NOW) };

describe('computeAvailableSlots', () => {
  it('gera horários no passo da loja, pula o intervalo e não ultrapassa o fechamento', () => {
    const result = times(computeAvailableSlots({ ...base, date: TOMORROW }));
    expect(result[0]).toBe('09:00');
    expect(result).toContain('11:30');
    expect(result).not.toContain('11:45');
    expect(result).not.toContain('12:00');
    expect(result).toContain('13:00');
    expect(result.at(-1)).toBe('17:30');
    expect(result).toHaveLength(30);
  });

  it('serviço longo precisa caber inteiro antes do intervalo e do fechamento', () => {
    const result = times(computeAvailableSlots({ ...base, service: combo, date: TOMORROW }));
    expect(result).toContain('11:00');
    expect(result).not.toContain('11:15');
    expect(result.at(-1)).toBe('17:00');
  });

  it('respeita antecedência mínima a partir de agora', () => {
    const result = times(computeAvailableSlots({ ...base, date: '2026-03-10' }));
    expect(result[0]).toBe('09:30');
    expect(result).not.toContain('09:15');
  });

  it('horário que começa exatamente no limite da antecedência é oferecido', () => {
    const now = new Date('2026-03-10T12:15:00.000Z');
    expect(times(computeAvailableSlots({ ...base, now, date: '2026-03-10' }))[0]).toBe('09:45');
  });

  it('dia fechado, profissional de folga ou serviço que ele não faz → vazio', () => {
    expect(computeAvailableSlots({ ...base, date: '2026-03-15' })).toEqual([]);
    expect(computeAvailableSlots({ ...base, professional: bruno, date: '2026-03-12' })).toEqual([]);
    expect(
      computeAvailableSlots({ ...base, professional: bruno, service: combo, date: TOMORROW }),
    ).toEqual([]);
  });

  it('agendamento existente bloqueia só o que sobrepõe (intervalo semiaberto)', () => {
    const busy = [
      {
        startMs: Date.parse('2026-03-11T13:00:00.000Z'),
        endMs: Date.parse('2026-03-11T13:30:00.000Z'),
      },
    ];
    const result = times(computeAvailableSlots({ ...base, busy, date: TOMORROW }));
    expect(result).toContain('09:30');
    expect(result).not.toContain('10:00');
    expect(result).not.toContain('10:15');
    expect(result).toContain('10:30');
  });

  it('calcula no fuso da loja mesmo com horário de verão', () => {
    const ny: ShopPolicy = { ...shop, timeZone: 'America/New_York', minLeadMinutes: 0 };
    const slots = computeAvailableSlots({
      ...base,
      shop: ny,
      now: new Date('2026-03-01T00:00:00Z'),
      date: '2026-03-09',
    });
    expect(slots[0]?.startUtc).toBe('2026-03-09T13:00:00.000Z');
    expect(times(slots, ny.timeZone)[0]).toBe('09:00');
  });
});

describe('busyIntervalsFor', () => {
  const hold = (expiresAtUtc: string, professionalId = ana.id): Hold => ({
    id: 'h',
    serviceId: haircut.id,
    professionalId,
    customerId: 'c',
    startUtc: '2026-03-11T15:00:00.000Z',
    endUtc: '2026-03-11T15:30:00.000Z',
    createdAtUtc: NOW,
    expiresAtUtc,
  });

  it('conta confirmados e holds válidos do profissional; ignora cancelados, expirados e outros', () => {
    const now = new Date(NOW);
    const busy = busyIntervalsFor(
      ana.id,
      [
        appointment(),
        appointment({ id: 'x', status: 'cancelled' }),
        appointment({ id: 'y', professionalId: bruno.id }),
      ],
      [
        hold('2026-03-10T12:05:00.000Z'),
        hold('2026-03-10T12:00:00.000Z'),
        hold('2026-03-10T12:05:00.000Z', bruno.id),
      ],
      now,
    );
    expect(busy).toHaveLength(2);
  });

  it('overlaps é semiaberto', () => {
    expect(overlaps({ startMs: 0, endMs: 10 }, { startMs: 10, endMs: 20 })).toBe(false);
    expect(overlaps({ startMs: 0, endMs: 11 }, { startMs: 10, endMs: 20 })).toBe(true);
  });
});

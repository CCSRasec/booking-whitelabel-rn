import { TZDate } from '@date-fns/tz';
import { format } from 'date-fns';

import type { LocalDate, Weekday } from './types';

const LOCAL_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
const HH_MM = /^([01]\d|2[0-3]):([0-5]\d)$/;

export function parseLocalDate(date: LocalDate): { year: number; month: number; day: number } {
  const match = LOCAL_DATE.exec(date);
  if (!match) throw new RangeError(`data inválida: ${date}`);
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const probe = new Date(Date.UTC(year, month - 1, day));
  if (probe.getUTCMonth() !== month - 1 || probe.getUTCDate() !== day) {
    throw new RangeError(`data inexistente: ${date}`);
  }
  return { year, month, day };
}

export function parseTime(time: string): { hours: number; minutes: number } {
  const match = HH_MM.exec(time);
  if (!match) throw new RangeError(`horário inválido: ${time}`);
  return { hours: Number(match[1]), minutes: Number(match[2]) };
}

/** Dia da semana de uma data de calendário; não depende de fuso. */
export function weekdayOf(date: LocalDate): Weekday {
  const { year, month, day } = parseLocalDate(date);
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay() as Weekday;
}

/** Converte "data + HH:mm na parede da loja" em instante UTC (ms). Respeita horário de verão. */
export function wallTimeToUtcMs(date: LocalDate, time: string, timeZone: string): number {
  const { year, month, day } = parseLocalDate(date);
  const { hours, minutes } = parseTime(time);
  return new TZDate(year, month - 1, day, hours, minutes, 0, 0, timeZone).getTime();
}

export function localDateOf(instant: Date | number, timeZone: string): LocalDate {
  return format(
    new TZDate(typeof instant === 'number' ? instant : instant.getTime(), timeZone),
    'yyyy-MM-dd',
  );
}

export function formatTimeInZone(isoUtc: string, timeZone: string): string {
  return format(new TZDate(Date.parse(isoUtc), timeZone), 'HH:mm');
}

export function addDays(date: LocalDate, days: number): LocalDate {
  const { year, month, day } = parseLocalDate(date);
  return new Date(Date.UTC(year, month - 1, day + days)).toISOString().slice(0, 10);
}

/** Próximas `count` datas da loja a partir de hoje no fuso dela (não no fuso do aparelho). */
export function upcomingDates(now: Date, timeZone: string, count: number): LocalDate[] {
  const today = localDateOf(now, timeZone);
  return Array.from({ length: count }, (_, i) => addDays(today, i));
}

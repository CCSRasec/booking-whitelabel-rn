import { weekdayOf, wallTimeToUtcMs } from './calendar';
import { type Interval, overlaps, toInterval } from './interval';
import type {
  Appointment,
  Hold,
  LocalDate,
  Professional,
  Service,
  ShopPolicy,
  Slot,
} from './types';
import { isHoldActive } from './hold';

const MINUTE = 60_000;

export interface AvailabilityInput {
  date: LocalDate;
  service: Service;
  professional: Professional;
  shop: ShopPolicy;
  busy: readonly Interval[];
  now: Date;
}

export function computeAvailableSlots(input: AvailabilityInput): Slot[] {
  const { date, service, professional, shop, busy, now } = input;
  if (!professional.serviceIds.includes(service.id)) return [];

  const weekday = weekdayOf(date);
  const hours = shop.weekly[String(weekday)];
  if (!hours || !professional.weekdays.includes(weekday)) return [];

  const tz = shop.timeZone;
  const openMs = wallTimeToUtcMs(date, hours.open, tz);
  const closeMs = wallTimeToUtcMs(date, hours.close, tz);
  const blocked: Interval[] = [
    ...hours.breaks.map((b) => ({
      startMs: wallTimeToUtcMs(date, b.start, tz),
      endMs: wallTimeToUtcMs(date, b.end, tz),
    })),
    ...busy,
  ];
  const earliestStartMs = now.getTime() + shop.minLeadMinutes * MINUTE;
  const durationMs = service.durationMinutes * MINUTE;
  const stepMs = shop.slotStepMinutes * MINUTE;

  const slots: Slot[] = [];
  for (let startMs = openMs; startMs + durationMs <= closeMs; startMs += stepMs) {
    if (startMs < earliestStartMs) continue;
    const candidate = { startMs, endMs: startMs + durationMs };
    if (blocked.some((b) => overlaps(candidate, b))) continue;
    slots.push({
      startUtc: new Date(candidate.startMs).toISOString(),
      endUtc: new Date(candidate.endMs).toISOString(),
    });
  }
  return slots;
}

/** Agendamentos confirmados e holds ainda válidos bloqueiam a agenda do profissional. */
export function busyIntervalsFor(
  professionalId: string,
  appointments: Iterable<Appointment>,
  holds: Iterable<Hold>,
  now: Date,
): Interval[] {
  const busy: Interval[] = [];
  for (const appointment of appointments) {
    if (appointment.professionalId === professionalId && appointment.status === 'confirmed') {
      busy.push(toInterval(appointment));
    }
  }
  for (const hold of holds) {
    if (hold.professionalId === professionalId && isHoldActive(hold, now)) {
      busy.push(toInterval(hold));
    }
  }
  return busy;
}

export interface Interval {
  startMs: number;
  endMs: number;
}

/** Intervalos semiabertos [start, end): um termina às 10:00 e outro começa às 10:00 sem conflito. */
export function overlaps(a: Interval, b: Interval): boolean {
  return a.startMs < b.endMs && b.startMs < a.endMs;
}

export function toInterval(slot: { startUtc: string; endUtc: string }): Interval {
  return { startMs: Date.parse(slot.startUtc), endMs: Date.parse(slot.endUtc) };
}

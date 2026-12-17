import type { Appointment, ShopPolicy } from './types';

export type ChangeDecision =
  | { allowed: true }
  | { allowed: false; reason: 'already_cancelled' | 'already_started' | 'notice_too_short' };

/** Cancelar e remarcar seguem a mesma regra: antecedência mínima contada até o início. */
export function evaluateChange(
  appointment: Pick<Appointment, 'status' | 'startUtc'>,
  now: Date,
  policy: Pick<ShopPolicy, 'minCancelNoticeMinutes'>,
): ChangeDecision {
  if (appointment.status === 'cancelled') return { allowed: false, reason: 'already_cancelled' };
  const untilStartMs = Date.parse(appointment.startUtc) - now.getTime();
  if (untilStartMs <= 0) return { allowed: false, reason: 'already_started' };
  if (untilStartMs < policy.minCancelNoticeMinutes * 60_000) {
    return { allowed: false, reason: 'notice_too_short' };
  }
  return { allowed: true };
}

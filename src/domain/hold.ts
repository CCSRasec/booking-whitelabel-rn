import type { Hold } from './types';

export function holdExpiry(now: Date, ttlMinutes: number): string {
  return new Date(now.getTime() + ttlMinutes * 60_000).toISOString();
}

export function isHoldActive(hold: Pick<Hold, 'expiresAtUtc'>, now: Date): boolean {
  return now.getTime() < Date.parse(hold.expiresAtUtc);
}

export function holdRemainingSeconds(hold: Pick<Hold, 'expiresAtUtc'>, now: Date): number {
  const remainingMs = Date.parse(hold.expiresAtUtc) - now.getTime();
  return remainingMs <= 0 ? 0 : Math.ceil(remainingMs / 1000);
}

export function formatCountdown(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds.toString().padStart(2, '0')}`;
}

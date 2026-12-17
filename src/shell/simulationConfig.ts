import type { SimulationConfig } from '@/data/SimulatedBookingApi';

const rate = (raw: string | undefined, fallback: number) => {
  const value = Number(raw);
  return raw === undefined || raw === '' || Number.isNaN(value)
    ? fallback
    : Math.min(1, Math.max(0, value));
};

const millis = (raw: string | undefined, fallback: number) => {
  const value = Number(raw);
  return raw === undefined || raw === '' || !Number.isFinite(value)
    ? fallback
    : Math.max(0, Math.round(value));
};

export function parseSimulationConfig(env: Record<string, string | undefined>): SimulationConfig {
  return {
    latencyMs: millis(env.EXPO_PUBLIC_SIM_LATENCY_MS, 600),
    failureRate: rate(env.EXPO_PUBLIC_SIM_FAILURE_RATE, 0),
    lostResponseRate: rate(env.EXPO_PUBLIC_SIM_LOST_RESPONSE_RATE, 0),
    competitorRate: rate(env.EXPO_PUBLIC_SIM_COMPETITOR_RATE, 0),
  };
}

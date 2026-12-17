import { render } from '@testing-library/react-native';
import type { ReactElement } from 'react';

import type { SimulatedBookingApiOptions } from '@/data/SimulatedBookingApi';
import { fixedClock } from '@/domain';
import { DependenciesProvider } from '@/shell/DependenciesProvider';
import { buildDependencies } from '@/shell/dependencies';

import { CUSTOMER, NOW, makeApi, sequentialIds, testBrand } from './fixtures';

export const mockRouter = { push: jest.fn(), replace: jest.fn(), back: jest.fn() };
export const mockParams: { current: Record<string, string> } = { current: {} };

export async function renderWithDependencies(
  ui: ReactElement,
  overrides: Partial<SimulatedBookingApiOptions> = {},
) {
  const clock = fixedClock(NOW);
  const { api } = makeApi({ clock, ...overrides });
  const dependencies = buildDependencies({
    brand: testBrand,
    api,
    clock,
    customer: CUSTOMER,
    newIdempotencyKey: sequentialIds('key'),
    retryDelayMs: 0,
  });
  const screen = await render(
    <DependenciesProvider value={dependencies}>{ui}</DependenciesProvider>,
  );
  return { ...screen, api, clock, dependencies };
}

/** Atraso controlado pelo teste: as chamadas ficam pendentes até `release()`. */
export function gatedDelay() {
  let open = false;
  const waiting: (() => void)[] = [];
  return {
    delay: () => (open ? Promise.resolve() : new Promise<void>((resolve) => waiting.push(resolve))),
    release: () => {
      open = true;
      waiting.splice(0).forEach((resolve) => resolve());
    },
  };
}

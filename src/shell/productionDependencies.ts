import Constants from 'expo-constants';
import { randomUUID } from 'expo-crypto';

import { SimulatedBookingApi } from '@/data/SimulatedBookingApi';
import { systemClock } from '@/domain';

import { DEMO_CUSTOMER, buildDemoAppointments } from './demoSeed';
import { type AppDependencies, buildDependencies } from './dependencies';
import { parseSimulationConfig } from './simulationConfig';
import type { Brand } from './theme';

function brandFromManifest(): Brand {
  const brand = Constants.expoConfig?.extra?.brand as Brand | undefined;
  if (!brand) throw new Error('Marca ausente no manifesto: o app.config.ts não rodou?');
  return brand;
}

export function createProductionDependencies(): AppDependencies {
  const brand = brandFromManifest();
  const { shop, catalog } = brand;
  const api = new SimulatedBookingApi({
    shop,
    services: catalog.services,
    professionals: catalog.professionals,
    clock: systemClock,
    // Expo só embute variáveis EXPO_PUBLIC_* quando lidas assim, uma a uma.
    config: parseSimulationConfig({
      EXPO_PUBLIC_SIM_LATENCY_MS: process.env.EXPO_PUBLIC_SIM_LATENCY_MS,
      EXPO_PUBLIC_SIM_FAILURE_RATE: process.env.EXPO_PUBLIC_SIM_FAILURE_RATE,
      EXPO_PUBLIC_SIM_LOST_RESPONSE_RATE: process.env.EXPO_PUBLIC_SIM_LOST_RESPONSE_RATE,
      EXPO_PUBLIC_SIM_COMPETITOR_RATE: process.env.EXPO_PUBLIC_SIM_COMPETITOR_RATE,
    }),
    newId: randomUUID,
    initialAppointments: buildDemoAppointments(
      shop,
      catalog.services,
      catalog.professionals,
      systemClock.now(),
    ),
  });
  return buildDependencies({
    brand,
    api,
    clock: systemClock,
    customer: DEMO_CUSTOMER,
    newIdempotencyKey: randomUUID,
  });
}

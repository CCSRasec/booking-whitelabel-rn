import { fixedClock } from '@/domain';
import { buildDemoAppointments, DEMO_CUSTOMER } from '@/shell/demoSeed';
import { buildDependencies } from '@/shell/dependencies';
import { parseSimulationConfig } from '@/shell/simulationConfig';
import { hexToRgbChannels, themeVariables } from '@/shell/theme';

import { NOW, makeApi, professionals, services, shop, testBrand } from '../support/fixtures';

describe('tema da marca', () => {
  it('converte hex em canais RGB', () => {
    expect(hexToRgbChannels('#1F3A5F')).toBe('31 58 95');
    expect(() => hexToRgbChannels('#123')).toThrow(RangeError);
  });

  it('gera uma variável CSS por token', () => {
    const vars = themeVariables(testBrand.colors);
    expect(vars['--color-primary']).toBe('17 34 51');
    expect(vars['--color-on-primary']).toBe('255 255 255');
    expect(Object.keys(vars)).toHaveLength(8);
  });
});

describe('parseSimulationConfig', () => {
  it('usa defaults sem variáveis', () => {
    expect(parseSimulationConfig({})).toEqual({
      latencyMs: 600,
      failureRate: 0,
      lostResponseRate: 0,
      competitorRate: 0,
    });
  });

  it('lê, limita taxas a 0..1 e ignora lixo', () => {
    expect(
      parseSimulationConfig({
        EXPO_PUBLIC_SIM_LATENCY_MS: '150.4',
        EXPO_PUBLIC_SIM_FAILURE_RATE: '0.3',
        EXPO_PUBLIC_SIM_LOST_RESPONSE_RATE: '7',
        EXPO_PUBLIC_SIM_COMPETITOR_RATE: 'abc',
      }),
    ).toEqual({ latencyMs: 150, failureRate: 0.3, lostResponseRate: 1, competitorRate: 0 });
    expect(parseSimulationConfig({ EXPO_PUBLIC_SIM_LATENCY_MS: '-5' }).latencyMs).toBe(0);
  });
});

describe('dados de demonstração', () => {
  it('cria um agendamento do cliente demo e um de outro cliente, dentro do expediente', () => {
    const seeded = buildDemoAppointments(shop, services, professionals, new Date(NOW));
    expect(seeded.map((a) => a.customerId)).toEqual([DEMO_CUSTOMER.id, 'customer-other']);
    expect(seeded[0]?.priceCents).toBe(4275);
    expect(Date.parse(seeded[0]!.startUtc)).toBeGreaterThan(
      Date.parse(NOW) + 3 * 86_400_000 - 86_400_000,
    );
  });

  it('sem catálogo não semeia nada', () => {
    expect(buildDemoAppointments(shop, [], professionals, new Date(NOW))).toEqual([]);
  });
});

describe('buildDependencies', () => {
  it('monta stores ligados ao mesmo repositório', async () => {
    const { api } = makeApi();
    const deps = buildDependencies({
      brand: testBrand,
      api,
      clock: fixedClock(NOW),
      customer: DEMO_CUSTOMER,
      newIdempotencyKey: () => 'k',
      retryDelayMs: 0,
    });
    expect(deps.session.getState().customer).toEqual(DEMO_CUSTOMER);
    await deps.booking.getState().loadServices();
    expect(deps.booking.getState().services.status).toBe('success');
  });
});

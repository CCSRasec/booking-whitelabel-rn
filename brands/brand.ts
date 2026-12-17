export const DEFAULT_BRAND_ID = 'barbearia-norte';

export interface TimeRangeConfig {
  start: string;
  end: string;
}

export interface WorkingHoursConfig {
  open: string;
  close: string;
  breaks: readonly TimeRangeConfig[];
}

export interface ShopConfig {
  timeZone: string;
  slotStepMinutes: number;
  minLeadMinutes: number;
  minCancelNoticeMinutes: number;
  holdTtlMinutes: number;
  onlineDiscountBps: number;
  bookingWindowDays: number;
  weekly: Partial<Record<string, WorkingHoursConfig>>;
}

export interface BrandColors {
  primary: string;
  onPrimary: string;
  background: string;
  surface: string;
  text: string;
  muted: string;
  danger: string;
  success: string;
}

export interface Brand {
  id: string;
  displayName: string;
  scheme: string;
  ios: { bundleIdentifier: string };
  android: { package: string };
  colors: BrandColors;
  shop: ShopConfig;
  catalog: {
    services: { id: string; name: string; durationMinutes: number; priceCents: number }[];
    professionals: { id: string; name: string; serviceIds: string[]; weekdays: number[] }[];
  };
}

const HEX = /^#[0-9A-Fa-f]{6}$/;
const HH_MM = /^([01]\d|2[0-3]):[0-5]\d$/;
const REVERSE_DNS = /^[a-z][a-z0-9]*(\.[a-z][a-z0-9]*)+$/;

export function resolveBrandId(
  env: Record<string, string | undefined>,
  available: readonly string[],
): string {
  const id = env.APP_BRAND?.trim() || DEFAULT_BRAND_ID;
  if (!available.includes(id)) {
    throw new Error(
      `APP_BRAND "${id}" desconhecida. Marcas disponíveis: ${[...available].sort().join(', ')}`,
    );
  }
  return id;
}

export function validateBrand(brand: Brand, expectedId?: string): Brand {
  const problems: string[] = [];
  const check = (ok: boolean, message: string) => {
    if (!ok) problems.push(message);
  };

  if (expectedId !== undefined) check(brand.id === expectedId, `id "${brand.id}" difere da pasta`);
  check(REVERSE_DNS.test(brand.ios.bundleIdentifier), 'ios.bundleIdentifier inválido');
  check(REVERSE_DNS.test(brand.android.package), 'android.package inválido');
  check(/^[a-z][a-z0-9]*$/.test(brand.scheme), 'scheme deve ser minúsculo e sem símbolos');
  for (const [name, value] of Object.entries(brand.colors)) {
    check(HEX.test(value), `cor ${name} deve ser #RRGGBB`);
  }

  const { shop } = brand;
  check(isValidTimeZone(shop.timeZone), `fuso ${shop.timeZone} inválido`);
  check(
    shop.slotStepMinutes > 0 && 60 % shop.slotStepMinutes === 0,
    'slotStepMinutes deve dividir 60',
  );
  check(
    Number.isInteger(shop.onlineDiscountBps) &&
      shop.onlineDiscountBps >= 0 &&
      shop.onlineDiscountBps <= 10_000,
    'onlineDiscountBps fora de 0..10000',
  );
  for (const [day, hours] of Object.entries(shop.weekly)) {
    if (!hours) continue;
    check(/^[0-6]$/.test(day), `dia da semana ${day} inválido`);
    const times = [hours.open, hours.close, ...hours.breaks.flatMap((b) => [b.start, b.end])];
    check(
      times.every((t) => HH_MM.test(t)),
      `horário inválido no dia ${day}`,
    );
    check(hours.open < hours.close, `abertura depois do fechamento no dia ${day}`);
  }

  const serviceIds = new Set(brand.catalog.services.map((s) => s.id));
  for (const service of brand.catalog.services) {
    check(
      Number.isSafeInteger(service.priceCents) && service.priceCents >= 0,
      `preço de ${service.id} deve ser centavos inteiros`,
    );
    check(
      service.durationMinutes > 0 && service.durationMinutes % shop.slotStepMinutes === 0,
      `duração de ${service.id} deve ser múltipla do passo`,
    );
  }
  for (const professional of brand.catalog.professionals) {
    check(
      professional.serviceIds.every((id) => serviceIds.has(id)),
      `${professional.id} referencia serviço inexistente`,
    );
  }

  if (problems.length > 0) {
    throw new Error(`brands/${brand.id}/brand.json inválido:\n- ${problems.join('\n- ')}`);
  }
  return brand;
}

function isValidTimeZone(timeZone: string): boolean {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone });
    return true;
  } catch {
    return false;
  }
}

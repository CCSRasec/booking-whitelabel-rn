import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';

import { type Brand, DEFAULT_BRAND_ID, resolveBrandId, validateBrand } from '../../brands/brand.ts';

const dir = join(__dirname, '..', '..', 'brands');
const ids = readdirSync(dir).filter((id) => existsSync(join(dir, id, 'brand.json')));
const read = (id: string) => JSON.parse(readFileSync(join(dir, id, 'brand.json'), 'utf8')) as Brand;

describe('resolveBrandId', () => {
  it('usa a marca padrão sem APP_BRAND', () => {
    expect(resolveBrandId({}, ids)).toBe(DEFAULT_BRAND_ID);
    expect(resolveBrandId({ APP_BRAND: '  ' }, ids)).toBe(DEFAULT_BRAND_ID);
  });

  it('aceita marca conhecida e recusa desconhecida listando as opções', () => {
    expect(resolveBrandId({ APP_BRAND: 'studio-luz' }, ids)).toBe('studio-luz');
    expect(() => resolveBrandId({ APP_BRAND: 'xpto' }, ids)).toThrow(/barbearia-norte, studio-luz/);
  });
});

describe('brand.json de cada marca', () => {
  it.each(ids)('%s é válida e tem ícones', (id) => {
    expect(() => validateBrand(read(id), id)).not.toThrow();
    expect(existsSync(join(dir, id, 'icon.png'))).toBe(true);
    expect(existsSync(join(dir, id, 'adaptive-foreground.png'))).toBe(true);
  });

  it('bundle ids são distintos: cada marca instala como app separado', () => {
    const bundles = ids.map((id) => read(id).ios.bundleIdentifier);
    expect(new Set(bundles).size).toBe(ids.length);
  });
});

describe('validateBrand', () => {
  const valid = () => structuredClone(read(DEFAULT_BRAND_ID));

  it.each<[string, (b: Brand) => void, RegExp]>([
    ['id diferente da pasta', (b) => (b.id = 'outra'), /difere da pasta/],
    ['bundle inválido', (b) => (b.ios.bundleIdentifier = 'Com.X'), /bundleIdentifier/],
    ['package inválido', (b) => (b.android.package = 'semponto'), /android.package/],
    ['scheme com hífen', (b) => (b.scheme = 'a-b'), /scheme/],
    ['cor curta', (b) => (b.colors.primary = '#FFF'), /cor primary/],
    ['fuso inexistente', (b) => (b.shop.timeZone = 'Marte/Base'), /fuso/],
    ['passo que não divide 60', (b) => (b.shop.slotStepMinutes = 25), /slotStepMinutes/],
    ['desconto acima de 100%', (b) => (b.shop.onlineDiscountBps = 10_001), /onlineDiscountBps/],
    ['preço com fração', (b) => (b.catalog.services[0]!.priceCents = 45.5), /centavos inteiros/],
    [
      'duração fora do passo',
      (b) => (b.catalog.services[0]!.durationMinutes = 20),
      /múltipla do passo/,
    ],
    [
      'serviço inexistente',
      (b) => (b.catalog.professionals[0]!.serviceIds = ['nada']),
      /serviço inexistente/,
    ],
    [
      'dia inválido',
      (b) => (b.shop.weekly['7'] = { open: '09:00', close: '10:00', breaks: [] }),
      /dia da semana 7/,
    ],
    ['horário mal formatado', (b) => (b.shop.weekly['2']!.open = '9h'), /horário inválido/],
    ['abre depois de fechar', (b) => (b.shop.weekly['2']!.open = '20:00'), /abertura depois/],
  ])('recusa %s', (_, mutate, message) => {
    const brand = valid();
    mutate(brand);
    expect(() => validateBrand(brand, DEFAULT_BRAND_ID)).toThrow(message);
  });
});

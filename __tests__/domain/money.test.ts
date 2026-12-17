import { discountCents, divideHalfEven, finalPriceCents, formatBRL } from '@/domain';

describe('divideHalfEven', () => {
  it.each([
    [5, 2, 2],
    [7, 2, 4],
    [15, 10, 2],
    [25, 10, 2],
    [26, 10, 3],
    [24, 10, 2],
    [-25, 10, -2],
    [-35, 10, -4],
    [0, 10, 0],
  ])('%i / %i = %i', (n, d, expected) => {
    expect(divideHalfEven(n, d)).toBe(expected);
  });

  it('rejeita divisor zero e não inteiros', () => {
    expect(() => divideHalfEven(1, 0)).toThrow(RangeError);
    expect(() => divideHalfEven(1.5, 2)).toThrow(RangeError);
  });
});

describe('desconto em pontos-base', () => {
  it('5% de R$ 74,99 = 374,95 centavos → 375 (acima da metade sobe)', () => {
    expect(discountCents(7499, 500)).toBe(375);
    expect(finalPriceCents(7499, 500)).toBe(7124);
  });

  it('meio exato vai para o par: 5% de R$ 0,50 = 2,5 → 2; de R$ 0,70 = 3,5 → 4', () => {
    expect(discountCents(50, 500)).toBe(2);
    expect(discountCents(70, 500)).toBe(4);
  });

  it('sem desconto e desconto total', () => {
    expect(finalPriceCents(4500, 0)).toBe(4500);
    expect(finalPriceCents(4500, 10_000)).toBe(0);
  });

  it('rejeita desconto fora da faixa e preço não inteiro', () => {
    expect(() => discountCents(100, -1)).toThrow(RangeError);
    expect(() => discountCents(100, 10_001)).toThrow(RangeError);
    expect(() => discountCents(10.5, 100)).toThrow(RangeError);
  });
});

describe('formatBRL', () => {
  it.each([
    [0, 'R$ 0,00'],
    [5, 'R$ 0,05'],
    [4500, 'R$ 45,00'],
    [123456789, 'R$ 1.234.567,89'],
    [-1050, '-R$ 10,50'],
  ])('%i → %s', (cents, text) => {
    expect(formatBRL(cents)).toBe(text);
  });
});

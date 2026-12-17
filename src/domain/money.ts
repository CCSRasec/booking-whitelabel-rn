export type Cents = number;

const BPS_SCALE = 10_000;

export function assertCents(value: number): Cents {
  if (!Number.isSafeInteger(value)) throw new RangeError(`centavos devem ser inteiros: ${value}`);
  return value;
}

/** Divide inteiros arredondando meio-para-par (bancário). */
export function divideHalfEven(numerator: number, denominator: number): number {
  if (!Number.isSafeInteger(numerator) || !Number.isSafeInteger(denominator) || denominator <= 0) {
    throw new RangeError('divisão exige inteiros seguros e divisor positivo');
  }
  const sign = numerator < 0 ? -1 : 1;
  const abs = Math.abs(numerator);
  const quotient = Math.floor(abs / denominator);
  const twiceRemainder = (abs % denominator) * 2;
  let rounded = quotient;
  if (twiceRemainder > denominator || (twiceRemainder === denominator && quotient % 2 === 1)) {
    rounded += 1;
  }
  return sign * rounded;
}

/** Desconto em pontos-base (500 = 5%), arredondado ao centavo meio-para-par. */
export function discountCents(price: Cents, discountBps: number): Cents {
  assertCents(price);
  if (!Number.isInteger(discountBps) || discountBps < 0 || discountBps > BPS_SCALE) {
    throw new RangeError(`desconto fora de 0..${BPS_SCALE} bps: ${discountBps}`);
  }
  return divideHalfEven(price * discountBps, BPS_SCALE);
}

export function finalPriceCents(price: Cents, discountBps: number): Cents {
  return price - discountCents(price, discountBps);
}

export function formatBRL(cents: Cents): string {
  assertCents(cents);
  const sign = cents < 0 ? '-' : '';
  const abs = Math.abs(cents);
  const reais = Math.floor(abs / 100)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const centavos = (abs % 100).toString().padStart(2, '0');
  return `${sign}R$ ${reais},${centavos}`;
}

import type { Brand, BrandColors } from '../../brands/brand.ts';

const TOKENS: Record<keyof BrandColors, string> = {
  primary: '--color-primary',
  onPrimary: '--color-on-primary',
  background: '--color-background',
  surface: '--color-surface',
  text: '--color-text',
  muted: '--color-muted',
  danger: '--color-danger',
  success: '--color-success',
};

/** "#1F3A5F" → "31 58 95": formato que o Tailwind usa com `rgb(var(--x) / alpha)`. */
export function hexToRgbChannels(hex: string): string {
  const match = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
  if (!match) throw new RangeError(`cor inválida: ${hex}`);
  return match
    .slice(1)
    .map((h) => parseInt(h, 16))
    .join(' ');
}

export function themeVariables(colors: BrandColors): Record<string, string> {
  return Object.fromEntries(
    (Object.keys(TOKENS) as (keyof BrandColors)[]).map((key) => [
      TOKENS[key],
      hexToRgbChannels(colors[key]),
    ]),
  );
}

export type { Brand };

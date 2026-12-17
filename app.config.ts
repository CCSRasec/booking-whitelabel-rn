import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import type { ConfigContext, ExpoConfig } from 'expo/config';

import { type Brand, resolveBrandId, validateBrand } from './brands/brand.ts';

const BRANDS_DIR = join(__dirname, 'brands');

function availableBrands(): string[] {
  return readdirSync(BRANDS_DIR).filter((id) => existsSync(join(BRANDS_DIR, id, 'brand.json')));
}

function readBrand(id: string): Brand {
  const raw = JSON.parse(readFileSync(join(BRANDS_DIR, id, 'brand.json'), 'utf8')) as Brand;
  return validateBrand(raw, id);
}

export default ({ config }: ConfigContext): ExpoConfig => {
  const brand = readBrand(resolveBrandId(process.env, availableBrands()));
  const assets = `./brands/${brand.id}`;

  return {
    ...config,
    name: brand.displayName,
    slug: `booking-${brand.id}`,
    scheme: brand.scheme,
    version: '1.0.0',
    platforms: ['ios', 'android'],
    orientation: 'portrait',
    userInterfaceStyle: 'light',
    icon: `${assets}/icon.png`,
    ios: {
      bundleIdentifier: brand.ios.bundleIdentifier,
      supportsTablet: false,
    },
    android: {
      package: brand.android.package,
      adaptiveIcon: {
        foregroundImage: `${assets}/adaptive-foreground.png`,
        backgroundColor: brand.colors.primary,
      },
    },
    plugins: [
      'expo-router',
      [
        'expo-splash-screen',
        { image: `${assets}/icon.png`, imageWidth: 160, backgroundColor: brand.colors.primary },
      ],
    ],
    experiments: { typedRoutes: true },
    extra: { brand },
  };
};

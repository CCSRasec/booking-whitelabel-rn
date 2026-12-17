import { vars } from 'nativewind';
import { type PropsWithChildren, useMemo } from 'react';
import { View } from 'react-native';

import type { BrandColors } from '../../brands/brand.ts';

import { themeVariables } from './theme';

/** Injeta as cores da marca como variáveis CSS; as classes `bg-primary` etc. leem delas. */
export function ThemeProvider({ colors, children }: PropsWithChildren<{ colors: BrandColors }>) {
  const style = useMemo(() => vars(themeVariables(colors)), [colors]);
  return (
    <View style={style} className="flex-1 bg-background">
      {children}
    </View>
  );
}

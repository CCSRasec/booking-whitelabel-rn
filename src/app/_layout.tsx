import '../../global.css';

import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';

import { DependenciesProvider } from '@/shell/DependenciesProvider';
import { ThemeProvider } from '@/shell/ThemeProvider';
import { createProductionDependencies } from '@/shell/productionDependencies';

export default function RootLayout() {
  const [dependencies] = useState(createProductionDependencies);
  const { colors, displayName } = dependencies.brand;

  return (
    <DependenciesProvider value={dependencies}>
      <ThemeProvider colors={colors}>
        <StatusBar style="light" />
        <Stack
          screenOptions={{
            headerStyle: { backgroundColor: colors.primary },
            headerTintColor: colors.onPrimary,
            contentStyle: { backgroundColor: colors.background },
          }}
        >
          <Stack.Screen name="index" options={{ title: displayName }} />
          <Stack.Screen name="booking/[serviceId]" options={{ title: 'Escolha o horário' }} />
          <Stack.Screen name="booking/confirm" options={{ title: 'Confirmação' }} />
          <Stack.Screen name="appointments" options={{ title: 'Meus agendamentos' }} />
        </Stack>
      </ThemeProvider>
    </DependenciesProvider>
  );
}

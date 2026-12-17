import type { PropsWithChildren } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';

export function Screen({ children }: PropsWithChildren) {
  return <View className="flex-1 bg-background px-4 pt-4">{children}</View>;
}

export function Title({ children }: PropsWithChildren) {
  return <Text className="mb-3 text-xl font-bold text-text">{children}</Text>;
}

export function Card({ children, testID }: PropsWithChildren<{ testID?: string }>) {
  return (
    <View testID={testID} className="mb-3 rounded-2xl bg-surface p-4 shadow-sm">
      {children}
    </View>
  );
}

export function Loading({ label }: { label: string }) {
  return (
    <View className="flex-1 items-center justify-center py-8" accessibilityLabel={label}>
      <ActivityIndicator testID="loading" />
      <Text className="mt-2 text-muted">{label}</Text>
    </View>
  );
}

export function EmptyState({ message, testID }: { message: string; testID?: string }) {
  return (
    <View testID={testID} className="items-center py-8">
      <Text className="text-center text-muted">{message}</Text>
    </View>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <View className="items-center py-8" accessibilityRole="alert">
      <Text className="mb-3 text-center text-danger">{message}</Text>
      <Button label="Tentar de novo" variant="outline" onPress={onRetry} testID="retry" />
    </View>
  );
}

export function Banner({
  message,
  tone = 'danger',
}: {
  message: string;
  tone?: 'danger' | 'success';
}) {
  const color = tone === 'danger' ? 'border-danger text-danger' : 'border-success text-success';
  return (
    <Text accessibilityRole="alert" className={`mb-3 rounded-xl border p-3 ${color}`}>
      {message}
    </Text>
  );
}

interface ButtonProps {
  label: string;
  onPress: () => void;
  variant?: 'solid' | 'outline' | 'danger';
  disabled?: boolean;
  busy?: boolean;
  testID?: string;
}

export function Button({ label, onPress, variant = 'solid', disabled, busy, testID }: ButtonProps) {
  const inactive = disabled || busy;
  const base = 'min-h-12 flex-row items-center justify-center rounded-xl px-4';
  const tone = {
    solid: 'bg-primary',
    outline: 'border border-primary bg-transparent',
    danger: 'border border-danger bg-transparent',
  }[variant];
  const text = { solid: 'text-on-primary', outline: 'text-primary', danger: 'text-danger' }[
    variant
  ];
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!inactive, busy: !!busy }}
      disabled={inactive}
      onPress={onPress}
      className={`${base} ${tone} ${inactive ? 'opacity-50' : ''}`}
    >
      {busy ? <ActivityIndicator className="mr-2" /> : null}
      <Text className={`font-semibold ${text}`}>{label}</Text>
    </Pressable>
  );
}

interface ChipProps {
  label: string;
  sublabel?: string;
  selected: boolean;
  onPress: () => void;
  testID?: string;
  disabled?: boolean;
}

export function Chip({ label, sublabel, selected, onPress, testID, disabled }: ChipProps) {
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityState={{ selected, disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      className={`mb-2 mr-2 min-h-12 items-center justify-center rounded-xl border px-3 py-2 ${
        selected ? 'border-primary bg-primary' : 'border-muted/40 bg-surface'
      } ${disabled ? 'opacity-50' : ''}`}
    >
      <Text className={`font-semibold ${selected ? 'text-on-primary' : 'text-text'}`}>{label}</Text>
      {sublabel ? (
        <Text className={`text-xs ${selected ? 'text-on-primary' : 'text-muted'}`}>{sublabel}</Text>
      ) : null}
    </Pressable>
  );
}

export function SectionLabel({ children }: PropsWithChildren) {
  return <Text className="mb-2 mt-4 text-sm font-semibold uppercase text-muted">{children}</Text>;
}

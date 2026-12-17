import { useRouter } from 'expo-router';
import { useEffect } from 'react';
import { FlatList, Pressable, Text, View } from 'react-native';

import { type Service, finalPriceCents, formatBRL } from '@/domain';
import { useBooking, useDependencies, useSession } from '@/shell/DependenciesProvider';
import { Button, Card, EmptyState, ErrorState, Loading, Screen } from '@/ui/components';
import { failureMessage } from '@/ui/messages';

export function ServicesScreen() {
  const router = useRouter();
  const { brand } = useDependencies();
  const customer = useSession((s) => s.customer);
  const services = useBooking((s) => s.services);
  const loadServices = useBooking((s) => s.loadServices);

  useEffect(() => {
    void loadServices();
  }, [loadServices]);

  const discountBps = brand.shop.onlineDiscountBps;

  const renderService = ({ item }: { item: Service }) => {
    const final = finalPriceCents(item.priceCents, discountBps);
    return (
      <Pressable
        testID={`service-${item.id}`}
        accessibilityRole="button"
        accessibilityLabel={`${item.name}, ${item.durationMinutes} minutos, ${formatBRL(final)}`}
        onPress={() =>
          router.push({ pathname: '/booking/[serviceId]', params: { serviceId: item.id } })
        }
      >
        <Card>
          <Text className="text-lg font-semibold text-text">{item.name}</Text>
          <View className="mt-1 flex-row items-center justify-between">
            <Text className="text-muted">{item.durationMinutes} min</Text>
            <View className="flex-row items-baseline">
              {final !== item.priceCents ? (
                <Text className="mr-2 text-sm text-muted line-through">
                  {formatBRL(item.priceCents)}
                </Text>
              ) : null}
              <Text className="font-bold text-primary">{formatBRL(final)}</Text>
            </View>
          </View>
        </Card>
      </Pressable>
    );
  };

  return (
    <Screen>
      <Text className="mb-1 text-muted">Olá, {customer.name}</Text>
      <Text className="mb-4 text-2xl font-bold text-text">Qual serviço hoje?</Text>
      {discountBps > 0 ? (
        <Text className="mb-3 text-success">
          {discountBps / 100}% de desconto agendando pelo app
        </Text>
      ) : null}

      {services.status === 'error' ? (
        <ErrorState message={failureMessage(services.error)} onRetry={loadServices} />
      ) : services.status === 'success' ? (
        <FlatList
          data={services.data}
          keyExtractor={(s) => s.id}
          renderItem={renderService}
          ListEmptyComponent={<EmptyState message="Nenhum serviço disponível no momento." />}
        />
      ) : (
        <Loading label="Carregando serviços" />
      )}

      <View className="pb-6 pt-2">
        <Button
          label="Meus agendamentos"
          variant="outline"
          testID="open-appointments"
          onPress={() => router.push('/appointments')}
        />
      </View>
    </Screen>
  );
}

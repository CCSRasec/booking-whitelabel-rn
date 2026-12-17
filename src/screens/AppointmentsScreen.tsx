import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { FlatList, Text, View } from 'react-native';

import { type Appointment, evaluateChange, formatBRL } from '@/domain';
import { useAppointments, useDependencies } from '@/shell/DependenciesProvider';
import { Banner, Button, Card, EmptyState, ErrorState, Loading, Screen } from '@/ui/components';
import { appointmentWhen } from '@/ui/format';
import { failureMessage, noticeLabel } from '@/ui/messages';

export function AppointmentsScreen() {
  const router = useRouter();
  const { brand, clock } = useDependencies();
  const appointments = useAppointments((s) => s.appointments);
  const cancellingId = useAppointments((s) => s.cancellingId);
  const actionError = useAppointments((s) => s.actionError);
  const load = useAppointments((s) => s.load);
  const cancel = useAppointments((s) => s.cancel);
  const [confirmingId, setConfirmingId] = useState<string>();

  useEffect(() => {
    void load();
  }, [load]);

  const now = clock.now();
  const notice = noticeLabel(brand.shop.minCancelNoticeMinutes);

  const renderItem = ({ item }: { item: Appointment }) => {
    const decision = evaluateChange(item, now, brand.shop);
    const upcoming = item.status === 'confirmed' && Date.parse(item.startUtc) > now.getTime();
    return (
      <Card testID={`appointment-${item.id}`}>
        <View className="flex-row justify-between">
          <Text className="text-lg font-semibold text-text">{item.serviceName}</Text>
          <Text className={item.status === 'cancelled' ? 'text-danger' : 'text-success'}>
            {item.status === 'cancelled' ? 'Cancelado' : upcoming ? 'Confirmado' : 'Concluído'}
          </Text>
        </View>
        <Text className="text-muted">com {item.professionalName}</Text>
        <Text className="mt-1 text-text">
          {appointmentWhen(item.startUtc, brand.shop.timeZone)}
        </Text>
        <Text className="font-bold text-primary">{formatBRL(item.priceCents)}</Text>

        {upcoming ? (
          decision.allowed ? (
            <View className="mt-3 flex-row gap-2">
              <View className="flex-1">
                <Button
                  label="Remarcar"
                  variant="outline"
                  testID={`reschedule-${item.id}`}
                  onPress={() =>
                    router.push({
                      pathname: '/booking/[serviceId]',
                      params: { serviceId: item.serviceId, reschedule: item.id },
                    })
                  }
                />
              </View>
              <View className="flex-1">
                {confirmingId === item.id ? (
                  <Button
                    label="Confirmar cancelamento"
                    variant="danger"
                    testID={`confirm-cancel-${item.id}`}
                    busy={cancellingId === item.id}
                    onPress={() => void cancel(item.id).then(() => setConfirmingId(undefined))}
                  />
                ) : (
                  <Button
                    label="Cancelar"
                    variant="danger"
                    testID={`cancel-${item.id}`}
                    onPress={() => setConfirmingId(item.id)}
                  />
                )}
              </View>
            </View>
          ) : (
            <Text testID={`locked-${item.id}`} className="mt-3 text-xs text-muted">
              Cancelamento e remarcação só até {notice} antes.
            </Text>
          )
        ) : null}
      </Card>
    );
  };

  return (
    <Screen>
      {actionError ? <Banner message={failureMessage(actionError)} /> : null}
      {appointments.status === 'error' ? (
        <ErrorState message={failureMessage(appointments.error)} onRetry={load} />
      ) : appointments.status === 'success' ? (
        <FlatList
          data={appointments.data}
          keyExtractor={(a) => a.id}
          renderItem={renderItem}
          ListEmptyComponent={
            <EmptyState testID="no-appointments" message="Você ainda não tem agendamentos." />
          }
        />
      ) : (
        <Loading label="Carregando agendamentos" />
      )}
    </Screen>
  );
}

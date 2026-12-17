import { useRouter } from 'expo-router';
import { useCallback, useEffect } from 'react';
import { Text, View } from 'react-native';

import { finalPriceCents, formatBRL } from '@/domain';
import { useAppointments, useBooking, useDependencies } from '@/shell/DependenciesProvider';
import { HoldCountdown } from '@/ui/HoldCountdown';
import { Banner, Button, Card, Screen, Title } from '@/ui/components';
import { appointmentWhen } from '@/ui/format';
import { failureMessage } from '@/ui/messages';

export function ConfirmScreen() {
  const router = useRouter();
  const { brand, clock, booking } = useDependencies();
  const hold = useBooking((s) => s.hold);
  const confirm = useBooking((s) => s.confirm);
  const rescheduleOf = useBooking((s) => s.rescheduleOf);
  const services = useBooking((s) => s.services);
  const professionals = useBooking((s) => s.professionals);
  const confirmHold = useBooking((s) => s.confirmHold);
  const expireHold = useBooking((s) => s.expireHold);
  const upsertAppointment = useAppointments((s) => s.upsert);

  useEffect(() => {
    if (confirm.status !== 'confirmed') return;
    upsertAppointment(confirm.appointment);
    if (rescheduleOf) upsertAppointment({ ...rescheduleOf, status: 'cancelled' });
  }, [confirm, rescheduleOf, upsertAppointment]);

  // Saiu da tela sem confirmar: devolve o horário em vez de esperar o hold expirar.
  useEffect(() => () => void booking.getState().releaseHold(), [booking]);

  const onExpire = useCallback(() => void expireHold(), [expireHold]);

  if (confirm.status === 'confirmed') {
    const appointment = confirm.appointment;
    return (
      <Screen>
        <View testID="confirmed" className="flex-1 justify-center">
          <Title>{rescheduleOf ? 'Remarcado!' : 'Agendado!'}</Title>
          <Card>
            <Text className="text-lg font-semibold text-text">{appointment.serviceName}</Text>
            <Text className="text-muted">com {appointment.professionalName}</Text>
            <Text className="mt-2 text-text">
              {appointmentWhen(appointment.startUtc, brand.shop.timeZone)}
            </Text>
            <Text className="mt-1 font-bold text-primary">{formatBRL(appointment.priceCents)}</Text>
          </Card>
          <Button
            label="Ver meus agendamentos"
            testID="go-appointments"
            onPress={() => router.replace('/appointments')}
          />
        </View>
      </Screen>
    );
  }

  if (!hold) {
    return (
      <Screen>
        {confirm.status === 'error' ? (
          <Banner message={failureMessage(confirm.error)} />
        ) : (
          <Text className="mb-3 text-muted">Nenhum horário reservado.</Text>
        )}
        <Button
          label="Escolher outro horário"
          testID="pick-another"
          onPress={() => router.back()}
        />
      </Screen>
    );
  }

  const service =
    services.status === 'success' ? services.data.find((s) => s.id === hold.serviceId) : undefined;
  const professional =
    professionals.status === 'success'
      ? professionals.data.find((p) => p.id === hold.professionalId)
      : undefined;

  return (
    <Screen>
      <Title>{rescheduleOf ? 'Confirmar remarcação' : 'Confirmar agendamento'}</Title>
      <Card testID="hold-summary">
        <Text className="text-lg font-semibold text-text">{service?.name}</Text>
        <Text className="text-muted">com {professional?.name}</Text>
        <Text className="mt-2 text-text">
          {appointmentWhen(hold.startUtc, brand.shop.timeZone)}
        </Text>
        {service ? (
          <Text className="mt-1 font-bold text-primary">
            {formatBRL(finalPriceCents(service.priceCents, brand.shop.onlineDiscountBps))}
          </Text>
        ) : null}
      </Card>
      <View className="mb-4">
        <HoldCountdown hold={hold} clock={clock} onExpire={onExpire} />
      </View>
      {confirm.status === 'error' ? <Banner message={failureMessage(confirm.error)} /> : null}
      <Button
        label={confirm.status === 'error' ? 'Tentar confirmar de novo' : 'Confirmar'}
        testID="confirm"
        busy={confirm.status === 'confirming'}
        onPress={() => void confirmHold()}
      />
    </Screen>
  );
}

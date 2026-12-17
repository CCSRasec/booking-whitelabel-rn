import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo } from 'react';
import { ScrollView, Text, View } from 'react-native';

import { formatTimeInZone, upcomingDates } from '@/domain';
import { useAppointments, useBooking, useDependencies } from '@/shell/DependenciesProvider';
import {
  Banner,
  Chip,
  EmptyState,
  ErrorState,
  Loading,
  Screen,
  SectionLabel,
} from '@/ui/components';
import { dayChipLabel } from '@/ui/format';
import { failureMessage } from '@/ui/messages';

export function ScheduleScreen() {
  const router = useRouter();
  const { serviceId, reschedule } = useLocalSearchParams<{
    serviceId: string;
    reschedule?: string;
  }>();
  const { brand, clock } = useDependencies();
  const timeZone = brand.shop.timeZone;

  const appointments = useAppointments((s) => s.appointments);
  const professionals = useBooking((s) => s.professionals);
  const slots = useBooking((s) => s.slots);
  const professionalId = useBooking((s) => s.professionalId);
  const date = useBooking((s) => s.date);
  const holding = useBooking((s) => s.holding);
  const holdError = useBooking((s) => s.holdError);
  const rescheduleOf = useBooking((s) => s.rescheduleOf);
  const { startBooking, selectProfessional, selectDate, holdSlot, reloadSlots } = useBooking(
    (s) => s,
  );

  const dates = useMemo(
    () => upcomingDates(clock.now(), timeZone, brand.shop.bookingWindowDays),
    [clock, timeZone, brand.shop.bookingWindowDays],
  );

  const original =
    reschedule && appointments.status === 'success'
      ? appointments.data.find((a) => a.id === reschedule)
      : undefined;

  useEffect(() => {
    if (!serviceId) return;
    void startBooking(serviceId, original);
  }, [serviceId, original, startBooking]);

  useEffect(() => {
    if (!date && dates[0]) void selectDate(dates[0]);
  }, [date, dates, selectDate]);

  const onPickSlot = async (slot: { startUtc: string; endUtc: string }) => {
    if (await holdSlot(slot)) router.push('/booking/confirm');
  };

  return (
    <Screen>
      <ScrollView>
        {rescheduleOf ? (
          <Banner
            tone="success"
            message="Remarcando: o horário atual só é liberado ao confirmar o novo."
          />
        ) : null}

        <SectionLabel>Profissional</SectionLabel>
        {professionals.status === 'error' ? (
          <ErrorState
            message={failureMessage(professionals.error)}
            onRetry={() => serviceId && void startBooking(serviceId, original)}
          />
        ) : professionals.status === 'success' ? (
          professionals.data.length === 0 ? (
            <EmptyState message="Nenhum profissional faz esse serviço." />
          ) : (
            <View className="flex-row flex-wrap">
              {professionals.data.map((p) => (
                <Chip
                  key={p.id}
                  testID={`professional-${p.id}`}
                  label={p.name}
                  selected={p.id === professionalId}
                  onPress={() => void selectProfessional(p.id)}
                />
              ))}
            </View>
          )
        ) : (
          <Loading label="Carregando profissionais" />
        )}

        {professionalId ? (
          <>
            <SectionLabel>Dia</SectionLabel>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              {dates.map((d) => {
                const label = dayChipLabel(d);
                return (
                  <Chip
                    key={d}
                    testID={`date-${d}`}
                    label={label.weekday}
                    sublabel={label.day}
                    selected={d === date}
                    onPress={() => void selectDate(d)}
                  />
                );
              })}
            </ScrollView>

            <SectionLabel>Horário</SectionLabel>
            {holdError ? <Banner message={failureMessage(holdError)} /> : null}
            {slots.status === 'error' ? (
              <ErrorState message={failureMessage(slots.error)} onRetry={reloadSlots} />
            ) : slots.status === 'success' ? (
              slots.data.length === 0 ? (
                <EmptyState
                  testID="no-slots"
                  message="Sem horários livres nesse dia. Tente outro."
                />
              ) : (
                <View className="flex-row flex-wrap">
                  {slots.data.map((slot) => {
                    const time = formatTimeInZone(slot.startUtc, timeZone);
                    return (
                      <Chip
                        key={slot.startUtc}
                        testID={`slot-${time}`}
                        label={time}
                        selected={false}
                        disabled={holding}
                        onPress={() => void onPickSlot(slot)}
                      />
                    );
                  })}
                </View>
              )
            ) : (
              <Loading label="Buscando horários" />
            )}
            <Text className="mb-6 mt-2 text-xs text-muted">
              Horários no fuso da loja ({timeZone}).
            </Text>
          </>
        ) : null}
      </ScrollView>
    </Screen>
  );
}

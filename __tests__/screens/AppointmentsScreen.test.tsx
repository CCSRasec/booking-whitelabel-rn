import { fireEvent, screen } from '@testing-library/react-native';

import { AppointmentsScreen } from '@/screens/AppointmentsScreen';

import { appointment } from '../support/fixtures';
import { mockRouter, renderWithDependencies } from '../support/render';

jest.mock('expo-router', () => {
  const { mockRouter: router } = jest.requireActual('../support/render');
  return { useRouter: () => router, useLocalSearchParams: () => ({}) };
});

beforeEach(() => jest.clearAllMocks());

const later = appointment({ id: 'later' });
const soon = appointment({
  id: 'soon',
  startUtc: '2026-03-10T13:00:00.000Z',
  endUtc: '2026-03-10T13:30:00.000Z',
});

describe('AppointmentsScreen', () => {
  it('estado vazio', async () => {
    await renderWithDependencies(<AppointmentsScreen />);
    expect(await screen.findByTestId('no-appointments')).toBeTruthy();
  });

  it('dentro do prazo mínimo bloqueia cancelar/remarcar e explica a regra', async () => {
    await renderWithDependencies(<AppointmentsScreen />, { initialAppointments: [soon] });
    expect(await screen.findByTestId('locked-soon')).toHaveTextContent(/até 2 horas antes/);
    expect(screen.queryByTestId('cancel-soon')).toBeNull();
  });

  it('cancela em dois toques', async () => {
    await renderWithDependencies(<AppointmentsScreen />, { initialAppointments: [later] });
    await fireEvent.press(await screen.findByTestId('cancel-later'));
    await fireEvent.press(screen.getByTestId('confirm-cancel-later'));
    expect(await screen.findByText('Cancelado')).toBeTruthy();
  });

  it('remarcar abre a agenda do mesmo serviço levando o agendamento', async () => {
    await renderWithDependencies(<AppointmentsScreen />, { initialAppointments: [later] });
    await fireEvent.press(await screen.findByTestId('reschedule-later'));
    expect(mockRouter.push).toHaveBeenCalledWith({
      pathname: '/booking/[serviceId]',
      params: { serviceId: 'corte', reschedule: 'later' },
    });
  });

  it('servidor recusando o cancelamento mostra o motivo', async () => {
    const { api } = await renderWithDependencies(<AppointmentsScreen />, {
      initialAppointments: [later],
    });
    const { BookingApiError } = jest.requireActual('@/data/BookingApi');
    jest
      .spyOn(api, 'cancelAppointment')
      .mockRejectedValue(new BookingApiError('policy_violation', 'notice_too_short'));
    await fireEvent.press(await screen.findByTestId('cancel-later'));
    await fireEvent.press(screen.getByTestId('confirm-cancel-later'));
    expect(await screen.findByText(/Fora do prazo/)).toBeTruthy();
  });
});

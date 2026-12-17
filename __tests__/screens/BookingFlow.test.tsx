import { act, fireEvent, screen } from '@testing-library/react-native';

import { BookingApiError } from '@/data/BookingApi';
import { ConfirmScreen } from '@/screens/ConfirmScreen';
import { ScheduleScreen } from '@/screens/ScheduleScreen';

import { TOMORROW, scriptedRandom } from '../support/fixtures';
import { mockParams, mockRouter, renderWithDependencies } from '../support/render';

jest.mock('expo-router', () => {
  const { mockRouter: router, mockParams: params } = jest.requireActual('../support/render');
  return { useRouter: () => router, useLocalSearchParams: () => params.current };
});

beforeEach(() => {
  jest.clearAllMocks();
  mockParams.current = { serviceId: 'corte' };
});

describe('ScheduleScreen', () => {
  it('profissional → dia → horário reserva e vai para a confirmação', async () => {
    const { dependencies } = await renderWithDependencies(<ScheduleScreen />);
    await fireEvent.press(await screen.findByTestId('professional-ana'));
    await fireEvent.press(await screen.findByTestId(`date-${TOMORROW}`));
    await fireEvent.press(await screen.findByTestId('slot-10:00'));

    await act(async () => {});
    expect(mockRouter.push).toHaveBeenCalledWith('/booking/confirm');
    expect(dependencies.booking.getState().hold?.startUtc).toBe('2026-03-11T13:00:00.000Z');
  });

  it('dia sem expediente mostra estado vazio', async () => {
    await renderWithDependencies(<ScheduleScreen />);
    await fireEvent.press(await screen.findByTestId('professional-ana'));
    await fireEvent.press(await screen.findByTestId('date-2026-03-15'));
    expect(await screen.findByTestId('no-slots')).toBeTruthy();
  });

  it('conflito ao reservar mostra aviso e tira o horário da lista', async () => {
    // Sorteios: profissionais (2), horários de hoje (2), horários de amanhã (2), hold: falha e concorrente.
    await renderWithDependencies(<ScheduleScreen />, {
      config: { competitorRate: 0.5 },
      random: scriptedRandom([0.9, 0.9, 0.9, 0.9, 0.9, 0.9, 0.9, 0.1, 0.9]),
    });
    await fireEvent.press(await screen.findByTestId('professional-ana'));
    await fireEvent.press(await screen.findByTestId(`date-${TOMORROW}`));
    await fireEvent.press(await screen.findByTestId('slot-10:00'));

    expect(await screen.findByText(/acabou de ser reservado por outra pessoa/)).toBeTruthy();
    expect(screen.queryByTestId('slot-10:00')).toBeNull();
    expect(mockRouter.push).not.toHaveBeenCalled();
  });
});

describe('ConfirmScreen', () => {
  async function withHold(overrides: Parameters<typeof renderWithDependencies>[1] = {}) {
    const result = await renderWithDependencies(<ConfirmScreen />, overrides);
    const booking = result.dependencies.booking.getState();
    await act(async () => {
      await booking.loadServices();
      await booking.startBooking('corte');
      await booking.selectProfessional('ana');
      await booking.selectDate(TOMORROW);
      await booking.holdSlot({
        startUtc: '2026-03-11T13:00:00.000Z',
        endUtc: '2026-03-11T13:30:00.000Z',
      });
    });
    return result;
  }

  it('mostra resumo, contagem e confirma', async () => {
    const { dependencies } = await withHold();
    expect(screen.getByText('Corte')).toBeTruthy();
    expect(screen.getByText('com Ana')).toBeTruthy();
    expect(screen.getByText('R$ 42,75')).toBeTruthy();
    expect(screen.getByTestId('hold-countdown')).toHaveTextContent(/5:00/);

    await fireEvent.press(screen.getByTestId('confirm'));
    expect(await screen.findByText('Agendado!')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('go-appointments'));
    expect(mockRouter.replace).toHaveBeenCalledWith('/appointments');
    expect(dependencies.booking.getState().hold).toBeUndefined();
  });

  it('conflito na confirmação explica e oferece escolher outro horário', async () => {
    const { api } = await withHold();
    jest.spyOn(api, 'confirmHold').mockRejectedValue(new BookingApiError('slot_taken', 'x'));

    await fireEvent.press(screen.getByTestId('confirm'));
    expect(await screen.findByText(/acabou de ser reservado por outra pessoa/)).toBeTruthy();
    await fireEvent.press(screen.getByTestId('pick-another'));
    expect(mockRouter.back).toHaveBeenCalled();
  });

  it('erro de rede mantém a reserva e permite tentar de novo', async () => {
    const { api } = await withHold();
    const spy = jest
      .spyOn(api, 'confirmHold')
      .mockRejectedValue(new BookingApiError('network', 'x'));

    await fireEvent.press(screen.getByTestId('confirm'));
    expect(await screen.findByText(/Sem conexão/)).toBeTruthy();
    expect(screen.getByText('Tentar confirmar de novo')).toBeTruthy();
    spy.mockRestore();
    await fireEvent.press(screen.getByTestId('confirm'));
    expect(await screen.findByText('Agendado!')).toBeTruthy();
  });

  it('reserva expira na tela quando a contagem chega a zero', async () => {
    jest.useFakeTimers();
    try {
      const { clock } = await withHold();
      await act(async () => {
        clock.advance(5 * 60_000);
        jest.advanceTimersByTime(1000);
      });
      expect(await screen.findByText(/O tempo da reserva acabou/)).toBeTruthy();
      expect(screen.queryByTestId('confirm')).toBeNull();
    } finally {
      jest.useRealTimers();
    }
  });

  it('sair da tela sem confirmar devolve o horário', async () => {
    const { api, unmount } = await withHold();
    const release = jest.spyOn(api, 'releaseHold');
    await act(async () => unmount());
    expect(release).toHaveBeenCalledTimes(1);
  });
});

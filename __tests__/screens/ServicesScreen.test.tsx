import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import { ServicesScreen } from '@/screens/ServicesScreen';

import { scriptedRandom } from '../support/fixtures';
import { gatedDelay, mockRouter, renderWithDependencies } from '../support/render';

jest.mock('expo-router', () => {
  const { mockRouter: router } = jest.requireActual('../support/render');
  return { useRouter: () => router, useLocalSearchParams: () => ({}) };
});

beforeEach(() => jest.clearAllMocks());

describe('ServicesScreen', () => {
  it('mostra carregando e depois os serviços com preço do app', async () => {
    const gate = gatedDelay();
    await renderWithDependencies(<ServicesScreen />, { delay: gate.delay });
    expect(screen.getByText('Carregando serviços')).toBeTruthy();

    gate.release();
    expect(await screen.findByText('Corte')).toBeTruthy();
    expect(screen.getByText('R$ 42,75')).toBeTruthy();
    expect(screen.getByText('R$ 45,00')).toBeTruthy();
    expect(screen.getByText('5% de desconto agendando pelo app')).toBeTruthy();
  });

  it('erro de rede mostra mensagem e tenta de novo', async () => {
    await renderWithDependencies(<ServicesScreen />, {
      config: { failureRate: 0.5 },
      random: scriptedRandom([0.1, 0.9]),
    });
    expect(await screen.findByText(/Sem conexão com o servidor/)).toBeTruthy();

    await fireEvent.press(screen.getByTestId('retry'));
    expect(await screen.findByText('Corte')).toBeTruthy();
  });

  it('lista vazia tem estado próprio', async () => {
    await renderWithDependencies(<ServicesScreen />, { services: [] });
    expect(await screen.findByText('Nenhum serviço disponível no momento.')).toBeTruthy();
  });

  it('tocar no serviço abre a escolha de horário', async () => {
    await renderWithDependencies(<ServicesScreen />);
    await fireEvent.press(await screen.findByTestId('service-corte'));
    expect(mockRouter.push).toHaveBeenCalledWith({
      pathname: '/booking/[serviceId]',
      params: { serviceId: 'corte' },
    });
    await fireEvent.press(screen.getByTestId('open-appointments'));
    await waitFor(() => expect(mockRouter.push).toHaveBeenLastCalledWith('/appointments'));
  });
});

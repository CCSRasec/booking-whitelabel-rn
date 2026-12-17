import type { BookingFailure } from '@/data/BookingRepository';

export function failureMessage(failure: BookingFailure): string {
  switch (failure.kind) {
    case 'offline':
      return 'Sem conexão com o servidor. Verifique a internet e tente de novo.';
    case 'conflict':
      return 'Esse horário acabou de ser reservado por outra pessoa. Escolha outro.';
    case 'hold_expired':
      return 'O tempo da reserva acabou e o horário foi liberado. Escolha de novo.';
    case 'not_allowed':
      return notAllowedMessage(failure.reason);
    case 'unknown':
      return 'Algo deu errado. Tente de novo em instantes.';
  }
}

function notAllowedMessage(reason: string): string {
  switch (reason) {
    case 'notice_too_short':
      return 'Fora do prazo: alterações só com a antecedência mínima da loja.';
    case 'already_started':
      return 'Esse horário já começou.';
    case 'already_cancelled':
      return 'Esse agendamento já foi cancelado.';
    default:
      return 'Operação não permitida.';
  }
}

export function noticeLabel(minutes: number): string {
  if (minutes % 1440 === 0) {
    const days = minutes / 1440;
    return days === 1 ? '24 horas' : `${days} dias`;
  }
  if (minutes % 60 === 0) {
    const hours = minutes / 60;
    return hours === 1 ? '1 hora' : `${hours} horas`;
  }
  return `${minutes} minutos`;
}

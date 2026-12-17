import { TZDate } from '@date-fns/tz';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale/pt-BR';

import { type LocalDate, parseLocalDate } from '@/domain';

export function dayChipLabel(date: LocalDate): { weekday: string; day: string } {
  const { year, month, day } = parseLocalDate(date);
  const d = new Date(year, month - 1, day);
  return { weekday: format(d, 'EEE', { locale: ptBR }).replace('.', ''), day: format(d, 'dd/MM') };
}

export function appointmentWhen(startUtc: string, timeZone: string): string {
  return format(new TZDate(Date.parse(startUtc), timeZone), "EEE, dd 'de' MMM 'às' HH:mm", {
    locale: ptBR,
  });
}

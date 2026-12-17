import {
  type Appointment,
  type Professional,
  type Service,
  type ShopPolicy,
  addDays,
  computeAvailableSlots,
  finalPriceCents,
  localDateOf,
} from '@/domain';

export const DEMO_CUSTOMER = { id: 'customer-demo', name: 'Cliente demo' };

/**
 * Um agendamento do cliente demo daqui a alguns dias e um de outro cliente amanhã,
 * para a agenda e a lista não começarem vazias.
 */
export function buildDemoAppointments(
  shop: ShopPolicy,
  services: readonly Service[],
  professionals: readonly Professional[],
  now: Date,
): Appointment[] {
  const service = services[0];
  const professional = professionals.find((p) => service && p.serviceIds.includes(service.id));
  if (!service || !professional) return [];

  const firstSlotFrom = (daysAhead: number, nth: number) => {
    const today = localDateOf(now, shop.timeZone);
    for (let offset = daysAhead; offset < shop.bookingWindowDays; offset++) {
      const slots = computeAvailableSlots({
        date: addDays(today, offset),
        service,
        professional,
        shop,
        busy: [],
        now,
      });
      const slot = slots[Math.min(nth, slots.length - 1)];
      if (slot) return slot;
    }
    return undefined;
  };

  const make = (id: string, customerId: string, slot: { startUtc: string; endUtc: string }) => ({
    id,
    serviceId: service.id,
    serviceName: service.name,
    professionalId: professional.id,
    professionalName: professional.name,
    customerId,
    startUtc: slot.startUtc,
    endUtc: slot.endUtc,
    priceCents: finalPriceCents(service.priceCents, shop.onlineDiscountBps),
    status: 'confirmed' as const,
  });

  const result: Appointment[] = [];
  const mine = firstSlotFrom(3, 2);
  if (mine) result.push(make('seed-demo', DEMO_CUSTOMER.id, mine));
  const theirs = firstSlotFrom(1, 1);
  if (theirs) result.push(make('seed-other', 'customer-other', theirs));
  return result;
}

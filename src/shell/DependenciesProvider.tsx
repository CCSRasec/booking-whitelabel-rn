import { type PropsWithChildren, createContext, useContext } from 'react';
import { useStore } from 'zustand';

import type { AppointmentsState } from '@/stores/appointmentsStore';
import type { BookingState } from '@/stores/bookingStore';
import type { SessionState } from '@/stores/sessionStore';

import type { AppDependencies } from './dependencies';

const DependenciesContext = createContext<AppDependencies | null>(null);

export function DependenciesProvider({
  value,
  children,
}: PropsWithChildren<{ value: AppDependencies }>) {
  return <DependenciesContext.Provider value={value}>{children}</DependenciesContext.Provider>;
}

export function useDependencies(): AppDependencies {
  const value = useContext(DependenciesContext);
  if (!value) throw new Error('DependenciesProvider ausente');
  return value;
}

export function useBooking<T>(selector: (state: BookingState) => T): T {
  return useStore(useDependencies().booking, selector);
}

export function useAppointments<T>(selector: (state: AppointmentsState) => T): T {
  return useStore(useDependencies().appointments, selector);
}

export function useSession<T>(selector: (state: SessionState) => T): T {
  return useStore(useDependencies().session, selector);
}

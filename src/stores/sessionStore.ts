import { createStore } from 'zustand/vanilla';

export interface Customer {
  id: string;
  name: string;
}

export interface SessionState {
  customer: Customer;
}

export type SessionStore = ReturnType<typeof createSessionStore>;

/** Sem login: o backend simulado conhece um cliente de demonstração. */
export function createSessionStore(customer: Customer) {
  return createStore<SessionState>()(() => ({ customer }));
}

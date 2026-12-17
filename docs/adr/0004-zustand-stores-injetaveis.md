# 0004 — Zustand com stores vanilla criados por fábrica

**Status:** aceita

## Contexto

O estado da jornada de agendamento atravessa telas: o serviço escolhido na primeira, profissional/dia/horário na segunda, hold e confirmação na terceira, e a lista de agendamentos é atualizada quando a confirmação termina. Há regras no meio: descartar resposta obsoleta de horários, reutilizar a chave de idempotência, recarregar a agenda depois de conflito.

## Decisão

- **Três stores Zustand**: `bookingStore` (jornada), `appointmentsStore` (lista, cancelamento) e `sessionStore` (cliente). Cada um é criado por uma fábrica (`createBookingStore(deps)`) com `zustand/vanilla`, recebendo repositório, relógio e gerador de chave.
- **Composição em `src/shell/dependencies.ts`**: produção usa o backend simulado, relógio do sistema e `expo-crypto`; testes passam relógio fixo e ids sequenciais.
- **Acesso por contexto** (`DependenciesProvider`) e hooks com seletor (`useBooking((s) => s.slots)`), então cada tela re-renderiza só com o pedaço que usa.
- **Estados carregáveis explícitos**: `Loadable<T>` = `idle | loading | success | error`. A tela faz `switch` no status, sem combinações impossíveis como `loading && error`.
- **Contador de requisição** em `reloadSlots`: se o usuário troca de dia antes da resposta chegar, a resposta antiga é ignorada.

## Alternativas consideradas

- **Redux Toolkit**: resolve, mas é muito código para quatro telas.
- **Context + useReducer**: re-renderiza todos os consumidores a cada mudança e mistura efeitos assíncronos com o reducer.
- **Store global importado direto** (`create()` no módulo): mais curto, mas o teste teria que resetar estado global entre casos e não daria para injetar o relógio.

## Consequências

- Store testado sem React (`store.getState().holdSlot(...)`), 14 casos só no `bookingStore`.
- As telas têm pouca lógica: leem estado, chamam ações, navegam.
- Duas instâncias do app (por exemplo, dois testes em paralelo) não compartilham estado.

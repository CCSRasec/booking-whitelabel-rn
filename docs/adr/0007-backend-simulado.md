# 0007 — Backend simulado em memória, com contrato e falhas configuráveis

**Status:** aceita

## Contexto

O projeto é para portfólio: tem que rodar clonando o repositório, sem conta em serviço nenhum, sem chave e sem custo. Mas precisa mostrar como o app lida com latência, queda de rede, resposta perdida e concorrência, que é o que dá trabalho num app de agendamento de verdade.

## Decisão

- **Contrato `BookingApi`** (`src/data/BookingApi.ts`): serviços, profissionais, disponibilidade, hold, liberar hold, confirmar, listar e cancelar. Erros são `BookingApiError` com código (`network`, `slot_taken`, `hold_expired`, `not_found`, `policy_violation`, `invalid_request`).
- **`SimulatedBookingApi`** guarda tudo em memória e aplica as mesmas regras de domínio que o app usa: recalcula a disponibilidade antes de aceitar um hold e confere a política de cancelamento no servidor, não só na tela.
- **Falhas configuráveis** (`.env.example`, variáveis `EXPO_PUBLIC_SIM_*`, lidas no bundle):
  - `LATENCY_MS`: espera em cada chamada;
  - `FAILURE_RATE`: falha antes de processar (nada muda);
  - `LOST_RESPONSE_RATE`: processa e perde a resposta;
  - `COMPETITOR_RATE`: outro cliente pega o horário no instante da reserva.
- **Sorteio, ids, espera e relógio injetáveis**: nos testes, `scriptedRandom([...])` decide exatamente qual chamada falha.
- **Repositório (`BookingRepository`)** traduz exceções em `Result<T, BookingFailure>`; a UI só conhece `offline | conflict | hold_expired | not_allowed | unknown` e transforma em mensagem em `src/ui/messages.ts`.
- **Dados de demonstração** (`src/shell/demoSeed.ts`): um agendamento do cliente demo a alguns dias e um de outro cliente amanhã, calculados a partir de "agora" para nunca ficarem no passado.

## Alternativas consideradas

- **Firebase/Supabase**: real, mas exige conta e chave, e o repositório público não rodaria "do zero".
- **MSW ou servidor HTTP local**: testaria a serialização, mas acrescenta processo e porta sem mudar o que o projeto quer mostrar.
- **Mock por teste (`jest.fn`) em tudo**: cada teste reinventaria o comportamento do servidor; o simulado concentra as regras num lugar.

## Consequências

- Trocar por um backend HTTP é escrever um `HttpBookingApi` que implementa o mesmo contrato; stores e telas não mudam.
- Os dados somem ao fechar o app. É de propósito: sem persistência, sem dado pessoal guardado.
- Não há autenticação: o cliente é fixo (`customer-demo`). Num app real, o id viria da sessão e o servidor nunca confiaria no id enviado pelo cliente.

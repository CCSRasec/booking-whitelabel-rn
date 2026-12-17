# 0006 — Reserva provisória com expiração e confirmação idempotente

**Status:** aceita

## Contexto

Entre escolher o horário e confirmar, o cliente lê o resumo. Sem reserva, outra pessoa pode pegar o horário nesse meio-tempo e o primeiro cliente só descobre no fim. E a confirmação é a operação que não pode duplicar: se a resposta se perde na rede e o app tenta de novo, o cliente não pode ficar com dois agendamentos.

## Decisão

```mermaid
sequenceDiagram
  participant App
  participant API as BookingApi
  App->>API: createHold(slot)
  API-->>App: Hold (expira em N min)
  Note over App: gera idempotencyKey para este hold
  App->>API: confirmHold(holdId, key)
  API--xApp: resposta perdida (rede)
  App->>API: confirmHold(holdId, key) [mesma chave]
  API-->>App: mesmo Appointment (sem duplicar)
```

- **Hold no servidor** com TTL da loja (`holdTtlMinutes`): enquanto válido, o horário some da disponibilidade para os outros. Um hold novo do mesmo cliente libera o anterior.
- **Expiração com relógio injetado**: `isHoldActive` é `agora < expiresAt` (no instante exato já expirou). A tela mostra a contagem regressiva; ao zerar, o store encerra o hold e recarrega a agenda. O store também checa a validade antes de chamar o servidor.
- **Chave de idempotência por hold**, gerada pelo app (`expo-crypto`): tentar confirmar de novo depois de erro de rede reusa a mesma chave. A chave só muda quando há um hold novo.
- **Servidor guarda chave → (hold, agendamento)**: mesma chave e mesmo hold devolve o agendamento já criado; mesma chave com outro hold é recusada.
- **O repositório repete só a confirmação, e só para erro de rede** (2 tentativas extras, espera crescente). Conflito e expiração não são repetidos: a resposta já é definitiva.
- **Conflito** (`slot_taken`): ao reservar ou confirmar, vira `{ kind: 'conflict' }`, a UI explica e a lista de horários é recarregada sem o horário perdido.
- **Remarcação** é hold novo + confirmação com `replacesAppointmentId`. O original só é cancelado quando o novo é confirmado, na mesma operação. Se o original já está dentro do prazo mínimo, a confirmação é recusada e nada muda.
- **Sair da tela de confirmação** libera o hold (melhor esforço; se falhar, ele expira sozinho).

## Alternativas consideradas

- **Sem hold, só checar na confirmação**: mais simples, mas o conflito aparece no último passo com mais frequência.
- **Chave nova a cada tentativa**: duplicaria agendamentos quando a resposta se perde. Há mutação manual cobrindo isso (docs/testes.md).
- **Retry em todas as chamadas**: criar hold não é idempotente aqui; repetir poderia trocar o hold do cliente sem ele perceber.

## Consequências

- O backend simulado tem `lostResponseRate` justamente para exercitar esse caminho, nos testes e no app.
- Num backend real, a tabela de idempotência precisaria de expiração e de restrição única no banco; o contrato do cliente não muda.

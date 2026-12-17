# Arquitetura

## Camadas

```
brands/            uma pasta por marca (brand.json + ícones) e a validação (brand.ts)
app.config.ts      resolve APP_BRAND → config nativa + extra.brand
src/
  app/             rotas do Expo Router (só reexportam telas) e _layout
  screens/         telas: Services, Schedule, Confirm, Appointments
  ui/              componentes, contagem regressiva, mensagens e formatação pt-BR
  stores/          Zustand: bookingStore, appointmentsStore, sessionStore
  data/            contrato BookingApi, SimulatedBookingApi, BookingRepository, Result
  domain/          regras puras: disponibilidade, calendário/fuso, hold, cancelamento, dinheiro, relógio
  shell/           composição de dependências, tema, config da simulação, dados de demonstração
```

A dependência só aponta para dentro: `screens → stores → data → domain`. O `domain` não importa React, Expo, Zustand nem `data` (regra no ESLint). O `shell` é o único lugar que conhece as implementações concretas.

```mermaid
flowchart TB
  subgraph build[Build]
    ENV[APP_BRAND] --> CFG[app.config.ts]
    BJ[brands/*/brand.json] --> CFG
  end
  CFG -->|extra.brand| SHELL

  subgraph app[App]
    SHELL[shell: dependências + ThemeProvider]
    SCREENS[screens + ui]
    STORES[stores Zustand]
    REPO[BookingRepository]
    API[(BookingApi)]
    SIM[SimulatedBookingApi]
    DOMAIN[domain: regras puras]
  end

  SHELL --> SCREENS
  SHELL --> STORES
  SCREENS -->|ações / seletores| STORES
  STORES --> REPO
  REPO -->|Result + BookingFailure| STORES
  REPO --> API
  SIM -.implementa.-> API
  SIM --> DOMAIN
  STORES --> DOMAIN
  SCREENS --> DOMAIN
```

## Fluxo principal: agendar

```mermaid
sequenceDiagram
  actor C as Cliente
  participant S as ScheduleScreen
  participant B as bookingStore
  participant R as BookingRepository
  participant A as SimulatedBookingApi

  C->>S: escolhe serviço, profissional, dia
  S->>B: selectDate(dia)
  B->>R: availability()
  R->>A: getAvailability()
  A->>A: computeAvailableSlots(expediente, ocupados, holds válidos, agora)
  A-->>B: horários
  C->>S: toca 10:00
  S->>B: holdSlot()
  B->>R: hold()
  alt horário livre
    A-->>B: Hold (expira em N min)
    B->>B: nova idempotencyKey
    S->>S: navega para /booking/confirm
  else outro cliente pegou
    A-->>B: slot_taken → conflict
    B->>R: recarrega horários
    S->>C: "acabou de ser reservado por outra pessoa"
  end
  C->>B: confirmHold() (ConfirmScreen)
  B->>R: confirm(hold, key)
  R->>A: confirmHold(key) (repete só se for erro de rede)
  A-->>B: Appointment
  B-->>C: "Agendado!"
```

## Regras e onde estão

| Regra | Onde |
|---|---|
| Grade de horários (expediente, intervalo, passo, duração, antecedência, ocupados) | `domain/availability.ts` |
| "Hoje" e horário de parede no fuso da loja, horário de verão | `domain/calendar.ts` |
| Hold vale até `expiresAt` (exclusivo) | `domain/hold.ts` |
| Cancelar/remarcar só com antecedência mínima | `domain/cancellation.ts` (tela e servidor usam a mesma função) |
| Desconto do app em pontos-base, meio-para-par | `domain/money.ts` |
| Idempotência da confirmação, conflito, um hold por cliente | `data/SimulatedBookingApi.ts` |
| Repetir só a confirmação e só em erro de rede | `data/BookingRepository.ts` |
| Resposta obsoleta de horários é descartada; chave reutilizada após erro de rede | `stores/bookingStore.ts` |
| Validação da marca no build | `brands/brand.ts` |

## Estados de tela

Cada carga usa `Loadable<T>` (`idle | loading | success | error`) e cada tela trata os quatro: carregando com indicador, vazio com texto próprio, erro com "Tentar de novo" e sucesso. Falhas chegam como `BookingFailure` e viram texto em `ui/messages.ts`, num só lugar.

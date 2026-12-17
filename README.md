# Booking White Label — React Native

[![CI](https://github.com/CCSRasec/booking-whitelabel-rn/actions/workflows/ci.yml/badge.svg)](https://github.com/CCSRasec/booking-whitelabel-rn/actions/workflows/ci.yml)

App de agendamento para pequenos negócios (barbearia, estúdio de estética) em que **um único código gera apps de marcas diferentes**, resolvidas no build. O cliente escolhe serviço → profissional → dia e horário livre → confirma. O horário fica em **reserva provisória** por alguns minutos, com contagem regressiva, até a confirmação, que é **idempotente**. Dá para ver, cancelar e remarcar agendamentos respeitando a antecedência mínima da loja. O backend é simulado em memória, com latência e falhas configuráveis, sem conta, chave ou custo.

Competências demonstradas: React Native com TypeScript strict, Expo (dev client, prebuild/CNG, config plugins), Expo Router com rotas tipadas, Zustand, NativeWind (Tailwind), white label por build, regras de domínio puras com fuso horário e dinheiro em centavos, concorrência e idempotência, Jest, React Native Testing Library e fluxos Maestro.

## Pré-requisitos

| Ferramenta | Versão |
|---|---|
| Node.js | 24 (fixado em `.nvmrc`) |
| npm | 11 |
| Expo SDK | 58 (`expo` 58.1, React Native 0.88, React 19.3, Hermes) |
| TypeScript | 6.0, `strict` + `noUncheckedIndexedAccess` |
| Android | Android Studio com SDK e JDK 21, para `expo run:android` |
| iOS | Xcode recente, para `expo run:ios` (opcional) |

Principais bibliotecas: Expo Router 58, Zustand 5, NativeWind 4.2 + Tailwind 3.4, date-fns 4 + @date-fns/tz, expo-crypto. Testes: Jest 30 + jest-expo, React Native Testing Library 14. Qualidade: ESLint 9 (config do Expo) + Prettier 3.

## Como rodar

```bash
npm ci
```

Escolha a marca com `APP_BRAND` (padrão: `barbearia-norte`) e gere o app nativo dela:

```bash
APP_BRAND=studio-luz npx expo prebuild --clean
APP_BRAND=studio-luz npx expo run:android   # ou run:ios
```

Depois do primeiro build, para só o Metro:

```bash
APP_BRAND=studio-luz npm start
```

Cada marca instala como um app separado (bundle id próprio), então as duas podem conviver no mesmo aparelho.

| Marca | `APP_BRAND` | Bundle id | Fuso | Particularidades |
|---|---|---|---|---|
| Barbearia Norte | `barbearia-norte` | `dev.ccsrasec.booking.barbearianorte` | America/Sao_Paulo | grade de 15 min, reserva de 5 min, cancelar até 2 h antes, 5% de desconto no app |
| Studio Luz | `studio-luz` | `dev.ccsrasec.booking.studioluz` | America/Manaus | grade de 30 min, reserva de 10 min, cancelar até 24 h antes, sem desconto |

### Simular rede ruim e concorrência

Nada é segredo, mas o arquivo real fica fora do git:

```bash
cp .env.example .env.local
```

| Variável | Efeito | Padrão |
|---|---|---|
| `EXPO_PUBLIC_SIM_LATENCY_MS` | espera em cada chamada | `600` |
| `EXPO_PUBLIC_SIM_FAILURE_RATE` | 0–1: falha antes de processar | `0` |
| `EXPO_PUBLIC_SIM_LOST_RESPONSE_RATE` | 0–1: processa e perde a resposta (mostra a idempotência) | `0` |
| `EXPO_PUBLIC_SIM_COMPETITOR_RATE` | 0–1: outro cliente pega o horário na hora da reserva | `0` |

As variáveis entram no bundle; reinicie o Metro com `--clear` ao mudar.

### Nova marca

1. Crie `brands/<id>/brand.json` (copie um existente; `id` igual ao nome da pasta).
2. `npm run icons` gera `icon.png` e `adaptive-foreground.png` na cor da marca.
3. `APP_BRAND=<id> npx expo config --type public` mostra a config resolvida. Se o JSON tiver problema (bundle id, cor, fuso, preço com fração, duração fora da grade), o comando falha listando cada um.

Com EAS Build (não usado aqui, para não gerar custo), seria um perfil por marca no `eas.json` com `env.APP_BRAND`.

## Testes e cobertura

```bash
npm test
npm run test:coverage
```

- **132 testes** passando (domínio, backend simulado, repositório, stores, marcas, quatro telas).
- Cobertura: **95,3%** das instruções, **87,4%** dos ramos; domínio 99% (100% dos ramos). Limite mínimo por camada no `jest.config.js`.
- **Mutação manual**: 28 mutações em regras de negócio, todas detectadas. Detalhes em [docs/testes.md](docs/testes.md).
- Fluxos **Maestro** em `.maestro/` (agendar, cancelar, conflito), **não executados**: precisam de aparelho/emulador.

## Lint e typecheck

```bash
npm run lint           # ESLint, zero warnings
npm run format:check   # Prettier
node scripts/generate-route-types.mjs && npm run typecheck
```

O primeiro passo do typecheck gera os tipos das rotas (o `expo start` também gera).

## CI

A mesma pipeline roda na máquina e no GitHub Actions:

```bash
scripts/ci.sh            # completa
scripts/ci.sh --skip-export
```

Passos: `npm ci` → Prettier → ESLint → rotas tipadas + `tsc --noEmit` → Jest com cobertura → para `barbearia-norte` e `studio-luz`, confere que a config resolvida tem o bundle id e o nome do `brand.json` e gera o bundle Android com Hermes (`expo export --platform android`). Não precisa de aparelho nem de serviço pago.

No GitHub, [.github/workflows/ci.yml](.github/workflows/ci.yml) roda o mesmo `scripts/ci.sh` em `ubuntu-latest` a cada push na `main` e em pull requests, com cancelamento de execuções antigas e permissão só de leitura. O relatório de cobertura fica como artefato (`cobertura`). Em repositório público, os runners padrão não têm custo.

## Arquitetura

```
brands/        uma pasta por marca + validação
app.config.ts  APP_BRAND → nome, bundle id, ícone, splash, extra.brand
src/
  app/         rotas do Expo Router (reexportam telas)
  screens/     Services, Schedule, Confirm, Appointments
  ui/          componentes, contagem regressiva, mensagens
  stores/      Zustand: booking, appointments, session
  data/        BookingApi (contrato), SimulatedBookingApi, BookingRepository
  domain/      disponibilidade, fuso, hold, cancelamento, dinheiro, relógio
  shell/       composição de dependências, tema, simulação
```

```mermaid
flowchart LR
  Screens -->|ações| Stores[Stores Zustand]
  Stores -->|estado| Screens
  Stores --> Repo[BookingRepository]
  Repo --> Api[(BookingApi)]
  Sim[SimulatedBookingApi] -.implementa.-> Api
  Sim --> Domain[domain: regras puras]
  Stores --> Domain
```

Camadas, fluxo de agendamento e onde está cada regra: [docs/arquitetura.md](docs/arquitetura.md).

## Decisões (ADRs)

| # | Decisão |
|---|---|
| [0001](docs/adr/0001-expo-com-prebuild.md) | Expo com prebuild (CNG) e dev client, sem projeto bare |
| [0002](docs/adr/0002-white-label-por-build.md) | White label resolvido no build, tema injetado no runtime |
| [0003](docs/adr/0003-expo-router-rotas-tipadas.md) | Expo Router com rotas tipadas |
| [0004](docs/adr/0004-zustand-stores-injetaveis.md) | Zustand com stores vanilla criados por fábrica |
| [0005](docs/adr/0005-motor-de-disponibilidade-e-fusos.md) | Motor de disponibilidade puro, no fuso da loja |
| [0006](docs/adr/0006-reserva-provisoria-e-idempotencia.md) | Reserva provisória com expiração e confirmação idempotente |
| [0007](docs/adr/0007-backend-simulado.md) | Backend simulado em memória, com falhas configuráveis |
| [0008](docs/adr/0008-nativewind-tema-por-variaveis.md) | NativeWind com cores da marca em variáveis CSS |
| [0009](docs/adr/0009-dinheiro-em-centavos.md) | Preço em centavos e desconto meio-para-par |
| [0010](docs/adr/0010-estrategia-de-testes.md) | Estratégia de testes |

## Segurança

- Nenhuma chave, token ou conta de serviço no código. As únicas variáveis são as da simulação, sem valor sensível, com exemplo em `.env.example`; `.env` e `.env*.local` estão no `.gitignore`.
- Sem dados pessoais: o cliente é fixo (`Cliente demo`) e os dados ficam só em memória.
- O "servidor" confere posse e prazo antes de cancelar ou remarcar; a tela só esconde o botão. A mesma função de regra roda nos dois lados.
- `android/` e `ios/` são gerados e não versionados, então não há keystore nem perfil de assinatura no repositório (`*.jks`, `*.p12`, `*.mobileprovision` também estão no `.gitignore`).

## Limitações conhecidas

- Backend em memória: os dados voltam ao estado inicial ao reabrir o app.
- Sem autenticação; o id do cliente é fixo.
- Horários aparecem no fuso da loja (escrito na tela), não no do aparelho.
- Ícones são placeholders geométricos gerados por script.
- Sem tema escuro; as marcas definem só a paleta clara.
- Fluxos Maestro e build nativo completo (`run:android`/`run:ios`) não foram executados nesta máquina; o `prebuild` Android foi gerado e conferido (applicationId, nome e cor da splash por marca).

## Evolução para produção

- `HttpBookingApi` implementando o mesmo contrato, com autenticação e o id do cliente vindo da sessão.
- Tabela de idempotência com expiração e restrição única no banco; expiração de holds por job no servidor.
- Push de lembrete (expo-notifications) e cancelamento pelo link da notificação.
- Persistência local da lista de agendamentos para abrir offline.
- EAS Build/Update com um perfil por marca, assinatura gerenciada e canais por ambiente.
- Telemetria de erro e métricas do funil (serviço → horário → confirmação).
- Tema escuro por marca e testes de acessibilidade no Maestro.

## Uso de IA

O projeto foi construído com apoio de assistente de IA (Claude) para gerar código, testes e documentação a partir das decisões descritas nos ADRs. Toda saída foi revisada, executada e verificada: lint, typecheck, testes, mutação manual e bundles de duas marcas rodando de verdade.

## Contribuições

Este é um portfólio pessoal e não aceita pull requests externos. Veja [CONTRIBUTING.md](CONTRIBUTING.md) e, para relatar vulnerabilidades, [SECURITY.md](SECURITY.md).

## Checklist

- [x] Um código, várias marcas resolvidas no build (`APP_BRAND`), com validação do `brand.json`
- [x] Tema da marca injetado no runtime (NativeWind + variáveis CSS)
- [x] Serviço → profissional → dia/horário → confirmação, com reserva provisória e contagem regressiva
- [x] Confirmação idempotente e conflito tratado com mensagem
- [x] Cancelar e remarcar com antecedência mínima, validada na tela e no servidor
- [x] Datas em UTC, fuso da loja, horário de verão, relógio injetável
- [x] Preços em centavos, arredondamento explícito
- [x] Carregando, vazio, erro e conflito em todas as telas
- [x] Jest + RNTL, mutação manual registrada, Maestro documentado
- [x] ESLint + Prettier + `tsc --noEmit` sem erros
- [x] `scripts/ci.sh` local e GitHub Actions com a mesma pipeline
- [x] Sem segredos, sem serviços pagos

## Licença

[MIT](LICENSE) © 2026 Chrystian Cesar dos Santos

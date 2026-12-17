# Estratégia de testes

## Pirâmide

| Nível | Onde | O que cobre |
|---|---|---|
| Unitário — domínio | `__tests__/domain` | grade de horários (passo, intervalo, fechamento, antecedência, folga do profissional, serviço que ele não faz, ocupados com intervalo semiaberto, horário de verão), calendário no fuso da loja, expiração do hold no instante exato, regra de cancelamento nas bordas, desconto meio-para-par, formatação de moeda |
| Unitário — dados | `__tests__/data` | backend simulado (hold, expiração, um hold por cliente, conflito, concorrente, idempotência, chave reutilizada, falha antes e depois de processar, remarcação atômica, cancelamento por dono e prazo), repositório (tradução de erros, retry só na confirmação e só para rede, mesma chave nas tentativas, espera crescente, desistência) |
| Unitário — stores | `__tests__/stores` | sequência de estados, resposta obsoleta descartada, chave mantida após erro de rede, expiração local e do servidor, conflito recarregando a agenda, confirmação dupla ignorada, remarcação, cancelamento e sua guarda |
| Unitário — shell e marcas | `__tests__/shell` | `resolveBrandId`, cada `brand.json` válido e com ícones, bundle ids distintos, 14 formas de `brand.json` inválido, conversão de cores em variáveis, leitura das variáveis da simulação, dados de demonstração |
| Tela (RNTL) | `__tests__/screens` | Serviços: carregando → lista com preço do app, erro → tentar de novo, vazio, navegação. Agenda: fluxo até a confirmação, dia sem horários, conflito ao reservar. Confirmação: resumo e contagem, sucesso, conflito, erro de rede com nova tentativa, expiração pela contagem, liberar hold ao sair. Agendamentos: vazio, bloqueio dentro do prazo, cancelar em dois toques, remarcar, recusa do servidor |
| E2E (Maestro) | `.maestro/` | agendar, cancelar, conflito. **Não executados**: precisam de aparelho/emulador e do Maestro instalado |

Tudo é determinístico: relógio fixo em terça, 10/03/2026, 09:00 de São Paulo; ids sequenciais; sorteio do backend roteirizado (`scriptedRandom`); latência controlada (`gatedDelay`) para observar o estado de carregamento.

## Resultado atual

- **132 testes** em 13 arquivos, todos passando.
- Cobertura total: **95,3% das instruções, 87,4% dos ramos, 96,5% das linhas**. Domínio 99% (100% de ramos), dados 98%, stores 99%.
- Limite no `jest.config.js`: `src/domain` ≥ 90% linhas e 85% ramos, `src/data` e `src/stores` ≥ 85% linhas.

## Mutação manual

Cobertura diz que a linha rodou; não diz que o teste falharia se ela estivesse errada. Para cada regra, quebrei um ponto de propósito, rodei só os testes da camada e desfiz (o script copiava o arquivo antes e restaurava no fim).

| Classe | Mutação | Resultado |
|---|---|---|
| `interval` | `<` → `<=` na sobreposição | morta |
| `availability` | `<` → `<=` na antecedência | morta |
| `availability` | `<=` → `<` no fechamento | morta |
| `availability` | ignora intervalos do expediente | morta |
| `availability` | hold expirado continua ocupando | morta |
| `calendar` | horário de parede tratado como UTC | morta |
| `cancellation` | `<` → `<=` na antecedência mínima | morta |
| `cancellation` | `<=` → `<` em "já começou" | morta |
| `hold` | `<` → `<=` na validade | morta |
| `money` | meio-para-cima em vez de meio-para-par | morta |
| `SimulatedBookingApi` | ignora a chave de idempotência | morta |
| `SimulatedBookingApi` | aceita hold expirado | morta |
| `SimulatedBookingApi` | remarcação não cancela o original | morta |
| `SimulatedBookingApi` | cobra sem desconto | morta |
| `SimulatedBookingApi` | mantém holds antigos do cliente | morta |
| `SimulatedBookingApi` | libera hold de qualquer cliente | morta |
| `BookingRepository` | repete qualquer erro, não só rede | morta |
| `BookingRepository` | sem retry | morta |
| `bookingStore` | chave nova a cada tentativa de confirmação | morta |
| `bookingStore` | sem guarda de resposta obsoleta | morta |
| `bookingStore` | conflito não recarrega horários | morta |
| `bookingStore` | erro de rede descarta o hold | morta |
| `bookingStore` | confirma sem checar a validade local | morta |
| `appointmentsStore` | sem guarda de cancelamento duplo | morta |
| `HoldCountdown` | não avisa a expiração | morta |
| `ConfirmScreen` | não libera o hold ao sair | morta |
| `brand.ts` | aceita passo que não divide 60 | morta |
| `brand.ts` | `resolveBrandId` aceita marca desconhecida | morta |

Nenhuma sobreviveu. Durante a escrita dos testes, dois casos passavam pelo motivo errado e foram corrigidos antes desta rodada: o teste de "resposta perdida" do repositório usava uma sequência de sorteios que fazia a primeira confirmação dar certo (passou a verificar que houve duas chamadas com a mesma chave), e o do backend simulado não contava o sorteio do concorrente.

## O que ficou sem teste automatizado

- **Renderização real do NativeWind** (cores aplicadas, layout): o Jest não executa o runtime de estilos. A conversão das cores é testada; o visual fica para os fluxos Maestro.
- **`productionDependencies.ts` e `ThemeProvider`**: só montam peças concretas (`expo-constants`, `expo-crypto`, `vars`). São exercitados pelo bundle de exportação da pipeline.
- **Rotas em `src/app/`**: reexportam telas; a tipagem das rotas é verificada pelo `tsc` com os tipos gerados.
- **Fluxos Maestro**: escritos, não executados (sem aparelho nesta máquina compartilhada).

## Como rodar

```bash
npm test                 # todos
npm run test:coverage    # com cobertura (relatório em coverage/)
npx jest __tests__/domain
```

Maestro (precisa de emulador/simulador com o app da marca instalado e o [Maestro](https://maestro.dev) no PATH):

```bash
APP_BRAND=barbearia-norte npx expo run:android
maestro test .maestro/
```

O fluxo de conflito pede um build com `EXPO_PUBLIC_SIM_COMPETITOR_RATE=1`.

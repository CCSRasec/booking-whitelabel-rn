# 0010 — Estratégia de testes: domínio forte, telas nos estados que importam, E2E documentado

**Status:** aceita

## Contexto

A regra de negócio (disponibilidade, expiração, cancelamento, idempotência, dinheiro) é o que mais quebra em app de agendamento e é a parte mais barata de testar. Testes de tela são mais lentos e frágeis; E2E precisa de aparelho, e a máquina de desenvolvimento é compartilhada.

## Decisão

- **Jest + jest-expo** para tudo que roda em Node: domínio, backend simulado, repositório, stores, validação de marca e tema.
- **React Native Testing Library 14** (render e eventos assíncronos) em quatro telas, cobrindo carregando, vazio, erro com nova tentativa, conflito, expiração da reserva e cancelamento fora do prazo. `expo-router` é mockado; o resto da pilha é real (store, repositório, backend simulado).
- **Determinismo**: relógio fixo (terça, 10/03/2026, 09:00 em São Paulo), ids sequenciais, sorteio roteirizado e espera controlada (`gatedDelay`) para ver o estado de carregamento.
- **Mutação manual** em cada regra de negócio: quebrar de propósito, confirmar que algum teste falha, desfazer. Resultado em `docs/testes.md`.
- **Limite de cobertura no Jest** por camada (`src/domain` ≥ 90% linhas, `src/data` e `src/stores` ≥ 85%). Falha a pipeline se cair.
- **Maestro** em `.maestro/` para agendar, cancelar e conflito. Ficam versionados e documentados como **não executados**: exigem aparelho ou emulador e o Maestro instalado.

## Alternativas consideradas

- **Snapshot de tela**: quebra a cada ajuste visual e não diz se a regra está certa.
- **Detox**: mais integrado ao RN, mas exige build nativo de teste; o Maestro lê melhor como especificação de fluxo.
- **Ferramenta de mutação automática (Stryker)**: dá para configurar depois, rodando local sob demanda.

## Consequências

- 132 testes rodam em poucos segundos (com cache quente), sem aparelho.
- O primeiro teste de tela de cada arquivo carrega o React Native inteiro; com cache frio passou de 5 s, por isso o `testTimeout` é 30 s.
- O que depende de aparelho (renderização real do NativeWind, gestos, ciclo de vida nativo) fica para os fluxos Maestro.

# 0003 — Expo Router com rotas tipadas e telas fora de `src/app`

**Status:** aceita

## Contexto

São quatro telas: serviços, escolha de horário, confirmação e meus agendamentos. A escolha de horário recebe o serviço e, na remarcação, o agendamento original. Navegação errada (rota que não existe, parâmetro faltando) só aparece em tempo de execução se não houver tipagem.

## Decisão

- **Expo Router** com rotas por arquivo em `src/app/`: `index`, `booking/[serviceId]`, `booking/confirm`, `appointments`. O `_layout.tsx` monta dependências, tema e o `Stack`.
- **Rotas tipadas** (`experiments.typedRoutes`): `router.push('/appointmentz')` não compila. O `expo start` gera `.expo/types/router.d.ts`; para o typecheck da pipeline, `scripts/generate-route-types.mjs` gera o mesmo arquivo sem subir servidor.
- **Arquivos de rota só reexportam** a tela de `src/screens/`. As telas não sabem onde estão no sistema de arquivos e são testadas com `expo-router` mockado.
- **Parâmetros mínimos na URL**: só ids (`serviceId`, `reschedule`). O estado da jornada (profissional, dia, hold) fica no store (ADR 0004), não na rota.

## Alternativas consideradas

- **React Navigation direto**: mais configuração e tipagem manual de `ParamList`. O Expo Router usa React Navigation por baixo e dá deep link de graça.
- **Estado da jornada na URL**: deixaria a confirmação abrir por deep link, mas o hold precisa existir no servidor; passar o id na URL não basta.

## Consequências

- Deep link funciona pelo `scheme` de cada marca (`barbearianorte://appointments`).
- Abrir `booking/confirm` sem hold mostra "Nenhum horário reservado" e um botão para voltar, em vez de quebrar.
- O gerador de tipos usa um módulo interno do `@expo/cli`; num upgrade de SDK, se o caminho mudar, o typecheck da pipeline falha cedo e avisa.

# 0008 — NativeWind (Tailwind) com cores da marca em variáveis CSS

**Status:** aceita

## Contexto

O mesmo componente precisa sair com as cores de cada marca. Com `StyleSheet`, a cor teria que vir de um objeto de tema passado a cada componente ou lido por hook, e cada estilo vira uma função.

## Decisão

- **NativeWind 4.2** (Tailwind 3.4) com `jsxImportSource: 'nativewind'` no Babel e `withNativeWind` no Metro. Tentei primeiro com o Expo SDK 58 e funcionou sem ajuste: o bundle de exportação traz as classes compiladas.
- **Tokens semânticos** no `tailwind.config.js` (`primary`, `on-primary`, `background`, `surface`, `text`, `muted`, `danger`, `success`) apontando para `rgb(var(--color-x) / <alpha-value>)`.
- **`ThemeProvider`** converte as cores do `brand.json` em canais RGB (`#1F3A5F` → `31 58 95`) e aplica com `vars()` na raiz. Componentes usam só `bg-primary`, `text-muted`, `border-muted/40`; nenhum conhece hex.
- **Cabeçalho da navegação** recebe as cores direto do `brand`, porque o `Stack` não lê classes.

## Alternativas consideradas

- **StyleSheet + tema por contexto**: sem dependência extra, mas mais código por componente e sem opacidade derivada (`/40`) de graça.
- **Tamagui / Restyle**: sistemas de tema completos; pesados para quatro telas.
- **NativeWind 5 (Tailwind 4)**: ainda em release candidate quando o projeto foi feito.

## Consequências

- Marca nova não toca em componente.
- `react-native-reanimated` e `react-native-worklets` entram como dependência por exigência do NativeWind.
- Os testes não verificam estilo (o resultado visual é responsabilidade do runtime do NativeWind); a conversão de cores é testada em `theme.ts`.

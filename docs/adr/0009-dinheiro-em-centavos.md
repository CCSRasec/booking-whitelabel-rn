# 0009 — Preço em centavos inteiros e desconto arredondado meio-para-par

**Status:** aceita

## Contexto

Serviços têm preço e algumas lojas dão desconto para quem agenda pelo app (`onlineDiscountBps`, em pontos-base: 500 = 5%). `number` em ponto flutuante não representa 0,1 com exatidão, e percentual sobre centavos gera frações que precisam de regra de arredondamento explícita.

## Decisão

- **Preço sempre em centavos inteiros** (`priceCents`). O `brand.json` é validado: preço com fração quebra o build.
- **Desconto em pontos-base inteiros**, calculado com aritmética inteira: `desconto = divideHalfEven(preço × bps, 10000)`.
- **Meio-para-par (bancário)**: 5% de R$ 0,50 = 2,5 centavos → 2; 5% de R$ 0,70 = 3,5 → 4. Acima da metade sobe (5% de R$ 74,99 = 374,95 → 375). Assim, em muitos agendamentos, o arredondamento não puxa os totais sempre para o mesmo lado.
- **O servidor grava o preço final** no agendamento: o valor mostrado depois não muda se a loja alterar o desconto.
- **Formatação sem `Intl`**: `formatBRL` usa divisão inteira e separadores fixos (`R$ 1.234,56`), igual em qualquer aparelho.
- Operações recusam valores que não são inteiros seguros (`Number.isSafeInteger`).

## Alternativas consideradas

- **Biblioteca decimal (dinero.js, big.js)**: resolveria, mas é dependência para uma única operação de percentual.
- **Meio-para-cima**: o arredondamento "da escola"; enviesa somas para cima.
- **`Intl.NumberFormat`**: depende do locale instalado no aparelho e do suporte do Hermes.

## Consequências

- Até 2⁵³ centavos (≈ R$ 90 trilhões) cabem sem perda; `preço × 10000` também cabe para qualquer preço realista e é verificado.
- Moeda com mais de duas casas exigiria um tipo com escala.

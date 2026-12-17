# 0002 — White label resolvido no build, tema injetado no runtime

**Status:** aceita

## Contexto

Cada loja (barbearia, estúdio) recebe um app com a própria identidade na loja de aplicativos: nome, ícone, bundle id, cores. As regras de agenda também mudam por loja: fuso, expediente, passo da grade, antecedência para cancelar, tempo da reserva provisória, desconto do app.

## Decisão

```mermaid
flowchart LR
  ENV[APP_BRAND=studio-luz] --> CFG[app.config.ts]
  JSON[brands/studio-luz/brand.json] --> CFG
  CFG -->|valida| VAL[brands/brand.ts]
  CFG -->|nome, bundle id, ícone, splash| NATIVE[prebuild → android/ ios/]
  CFG -->|extra.brand| MANIFEST[manifesto embutido]
  MANIFEST -->|expo-constants| RUNTIME[ThemeProvider + backend simulado]
```

- **Uma pasta por marca** em `brands/<id>/` com `brand.json` (identidade, cores, regras da loja e catálogo de demonstração) e os ícones.
- **`app.config.ts` lê `APP_BRAND`** (padrão `barbearia-norte`), valida o JSON com `validateBrand` e falha o build com a lista de problemas se algo estiver errado: bundle id fora do formato, cor que não é `#RRGGBB`, fuso inexistente, preço com fração, duração que não cabe no passo da grade, profissional que aponta para serviço inexistente.
- **A marca vai para `extra.brand`** no manifesto. O runtime lê de `expo-constants` e nunca importa `brands/`: o bundle JavaScript é o mesmo para todas as marcas, e só a marca escolhida entra no binário.
- **Tema por variáveis CSS** (ADR 0008): as cores viram `--color-*` no `ThemeProvider`.
- **Ícones placeholder gerados** por `scripts/generate-brand-icons.mjs` (Node puro, sem dependência), na cor da marca.

## Alternativas consideradas

- **Escolher a marca em runtime** (tela de seleção ou variável `EXPO_PUBLIC_*`): um único binário, mas nome e ícone na loja seriam iguais para todos. Não serve para white label de verdade.
- **Importar todos os `brand.json` no bundle** e escolher pelo id: simples, mas cada app levaria os dados das outras lojas.
- **Flavors nativos**: ver ADR 0001.

## Consequências

- Marca nova = nova pasta com `brand.json` + `npm run icons`. Nenhum código muda.
- Gerar cada build:

  ```bash
  APP_BRAND=studio-luz npx expo prebuild --clean
  APP_BRAND=studio-luz npx expo run:android
  ```

  Com EAS (não usado aqui, só documentado), o `APP_BRAND` iria no `env` de um perfil por marca no `eas.json`.
- O `scripts/ci.sh` confere, para duas marcas, que a config resolvida tem o bundle id e o nome do `brand.json` e gera o bundle Android de cada uma.
- No app real, as regras da loja viriam do backend; aqui ficam no `brand.json` porque o backend é simulado e roda no aparelho.

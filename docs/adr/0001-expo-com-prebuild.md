# 0001 — Expo com prebuild (CNG) e dev client, sem projeto bare

**Status:** aceita

## Contexto

O app precisa gerar binários de marcas diferentes a partir do mesmo código, com bundle id, nome, ícone e splash próprios. Num projeto bare, cada marca vira um conjunto de `productFlavors` no Gradle e de targets/schemes no Xcode, mantidos à mão nas duas plataformas. Isso escala mal: cada marca nova mexe em arquivos nativos que pouca gente revisa com cuidado.

## Decisão

- **Expo SDK 58 com Continuous Native Generation**: `android/` e `ios/` não são versionados (estão no `.gitignore`). São gerados por `npx expo prebuild` a partir do `app.config.ts`.
- **Configuração nativa só por config plugins** (`expo-router`, `expo-splash-screen`). Se um dia precisar de algo que nenhum plugin oferece, escreve-se um plugin local em vez de editar a pasta gerada.
- **Dev client** (`expo-dev-client`) em vez de Expo Go: o app roda com o binário da própria marca e aceita módulos nativos fora do Expo Go.

## Alternativas consideradas

- **Bare React Native com flavors/schemes**: controle total, mas cada marca duplica configuração em duas plataformas e o diff nativo fica gigante a cada upgrade do RN.
- **Expo Go**: rápido para começar, mas não tem bundle id por marca nem aceita módulos nativos próprios.

## Consequências

- Upgrade de SDK vira trocar versões e rodar `prebuild --clean`, sem merge manual de arquivos nativos.
- Quem precisa depurar código nativo gera as pastas localmente; elas não entram em revisão.
- O build exige `prebuild` antes de `run:android`/`run:ios` (o script `npm run prebuild` faz isso com `--clean`).
- Validado sem aparelho: `APP_BRAND=studio-luz npx expo prebuild --platform android --no-install` gera `applicationId 'dev.ccsrasec.booking.studioluz'`, `app_name` "Studio Luz" e a cor da splash da marca.

# 0005 — Motor de disponibilidade puro, no fuso da loja, com date-fns + @date-fns/tz

**Status:** aceita

## Contexto

O horário oferecido depende de: expediente do dia da semana, intervalos (almoço), dias em que o profissional trabalha, duração do serviço, passo da grade (15 ou 30 min), antecedência mínima a partir de agora, agendamentos confirmados e reservas provisórias ainda válidas. Tudo isso é horário de parede da loja ("abre às 09:00 em Manaus"), mas os instantes trafegam e são comparados em UTC. O cliente pode estar em outro fuso, e há fusos com horário de verão.

## Decisão

- **`computeAvailableSlots` em `src/domain/availability.ts`**, função pura sem React nem I/O. O ESLint proíbe imports de React, Expo, Zustand e da camada de dados em `src/domain`.
- **Instantes em ISO-8601 UTC**; comparação interna em milissegundos.
- **Datas de calendário como `LocalDate` (`YYYY-MM-DD`) no fuso da loja.** "Hoje" é hoje na loja: 23:30 em São Paulo já é amanhã em UTC, e o app mostra o dia da loja.
- **Conversão parede → UTC com `TZDate` do `@date-fns/tz`**, que respeita horário de verão. Teste com Nova York na semana da troca (08/03/2026): 09:00 vira 14:00Z antes e 13:00Z depois.
- **Intervalos semiabertos `[início, fim)`**: um atendimento que termina às 10:00 não conflita com outro que começa às 10:00.
- **O serviço precisa caber inteiro**: um serviço de 60 min não começa às 11:15 se o almoço é às 12:00, nem termina depois do fechamento.
- **O horário é exibido no fuso da loja**, com o fuso escrito na tela: o cliente vai até a loja.
- **Relógio injetável** (`Clock`) em tudo que depende de "agora".

## Alternativas consideradas

- **`Date` puro + offset fixo**: quebra com horário de verão e com lojas em fusos diferentes.
- **Temporal (polyfill)**: a API certa para o problema, mas o polyfill é grande para o bundle do Hermes e ainda instável no ecossistema RN. Fica como evolução quando o Hermes tiver Temporal nativo.
- **Luxon / Day.js com plugin de fuso**: funcionam; o date-fns é modular (só entra o que se usa) e o `@date-fns/tz` é do mesmo time, usando o `Intl` que o Hermes já traz.

## Consequências

- A mesma função roda no "servidor" simulado (para validar o hold) e poderia rodar num backend Node real sem mudança.
- O `Intl` com fusos precisa estar disponível no motor JavaScript (Hermes tem nas duas plataformas).
- Validação do `brand.json` garante que o passo divide 60 e que a duração é múltipla do passo, então a grade nunca fica "torta".

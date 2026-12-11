# Contribuindo / Contributing

## Ambiente

Node 22+, npm, e (para o app) Flutter estável.

```bash
npm ci
npm run check        # tsc --noEmit + eslint
npm test             # Vitest: unidade + integração (D1/R2 em memória pelo Miniflare)
npm run test:e2e     # Playwright: build, banco local limpo, fluxos completos, 4 larguras, axe
npm run screenshots  # capturas/<tela>-<largura>.png (390, 768, 1366, 1440)
cd app && flutter gen-l10n && flutter analyze && flutter test
```

## Regras do código

- Arquivo de produção até 300 linhas (acima de 500 é defeito); função até 40; componente de UI até 200.
- Nada de `any`, `@ts-ignore`, `console.log`, TODO ou código morto. `python3 _padrao/medir_codigo.py .` mede.
- Regra de negócio fica em módulo puro e testável (`src/lib`, `src/server/content`); rota e componente só orquestram.
- Validação compartilhada (Zod em `src/lib/validation.ts`) vale no cliente e no servidor.
- Interface: componentes próprios (`src/ui`), uma só família tipográfica, animação só com `transform`/`opacity` e respeitando `prefers-reduced-motion`. Confirmações usam o modal do produto, nunca `alert`/`confirm`/`prompt`.
- Provedores reais (SMTP, FCM) entram por variável de ambiente; doubles só em teste (`scripts/stack.mjs` sobe os do e2e).
- Commits pequenos, em português, no imperativo ou descrevendo o que mudou.

## Pull request

Descreva o problema e como verificou. `npm run check`, `npm test` e `npm run test:e2e` precisam passar; mudanças no app precisam de `flutter analyze` e `flutter test`.

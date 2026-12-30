# Pautra

[![License: MIT](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6)
![Cloudflare](https://img.shields.io/badge/Cloudflare-Workers%20%2B%20D1%20%2B%20R2-f38020)
![Flutter](https://img.shields.io/badge/Flutter-Android%20%2B%20iOS-02569B)

[English](README.md) · **[Português](README.pt-BR.md)** · [Español](README.es.md)

**Portal de notícias, painel editorial e aplicativo para jornais e portais locais: a capa é montada como o espelho de uma primeira página, e a leitura custa poucas linhas do banco.**

Cada jornal tem o seu portal em `/j/<jornal>`, uma "Mesa de pauta" para a redação (fila de matérias à esquerda, espelho da capa à direita) e um aplicativo Flutter que lê a mesma API pública. A interface do painel está em português do Brasil (mercado-alvo); o portal e o aplicativo falam pt-BR, inglês e espanhol, e código, documentação e testes são legíveis em inglês também.

![Mesa de pauta: fila de matérias e espelho da capa](docs/assets/mesa-1440.png)

## O que funciona hoje

- **Portal público** (Astro SSR na borda): capa com manchete, destaques e colunas; editoria com "carregar mais" por cursor; matéria com tempo de leitura, foto 3:2 com ponto focal, capitular e compartilhar/salvar; busca com trechos destacados (FTS5); RSS e sitemap por jornal. Idioma do portal: pt-BR, en ou es.
- **Painel editorial:** a fila (com busca e filtros) e o espelho da capa (arrastar e soltar, ou "Publicar em…" acessível pelo teclado), um editor com título e linha fina no topo, salvamento automático, foto com ponto focal, barra de formatação e prévia lado a lado sincronizada na rolagem, agenda de publicações, push por editoria e ajustes (portal, editorias, equipe, jornais). Toda ação destrutiva fica num menu ⋯ e pede confirmação num modal do produto.
- **Contas:** cadastro, login, papéis (dona/dono, editor, repórter), convite por e-mail e recuperação de senha por link de uso único enviado por SMTP. Sem SMTP configurado a rota responde um erro visível; o token nunca volta ao navegador.
- **Cache de borda com invalidação:** a leitura pública fica na borda por 30 s, 60 s ou 5 min (configurável) e é limpa na hora quando algo é publicado, retirado do ar, editado ou quando o espelho muda.
- **Push por editoria (FCM HTTP v1):** um tópico por editoria (`<jornal>__<editoria>`), limite de 3 envios por editoria por dia, contagem de leitores por editoria.
- **Aplicativo Flutter** (`app/`): capa por editoria com busca, matéria, favoritas salvas no aparelho, leitura offline das matérias abertas, compartilhar e alertas por editoria. EN (padrão), pt-BR e ES.

<table>
  <tr>
    <td><img src="docs/assets/editor-1440.png" alt="Editor com prévia lado a lado"></td>
    <td><img src="docs/assets/portal-home-1440.png" alt="Capa do portal"></td>
  </tr>
  <tr>
    <td><img src="docs/assets/agenda-1440.png" alt="Agenda de publicações"></td>
    <td><img src="docs/assets/push-1440.png" alt="Notificações push"></td>
  </tr>
</table>

No celular:

<img src="docs/assets/mesa-390.png" alt="Mesa de pauta no celular" width="220"> <img src="docs/assets/editor-390.png" alt="Editor no celular" width="220"> <img src="docs/assets/portal-home-390.png" alt="Portal no celular" width="220">

- **Interface:** fundo de papel quente, fios duplos tipográficos e acento ameixa; Literata + Sofia Sans servidas localmente; [Bootstrap Icons](public/licenses/bootstrap-icons-MIT.txt). Barra lateral recolhível no painel e barra inferior no celular; a landing tem uma bancada ilustrativa que leva a matéria da pauta à capa e ao feed RSS.

## O que não é

- A interface do painel editorial existe só em português do Brasil; o portal público e o aplicativo Flutter são as partes multilíngues (pt-BR, en, es).
- Sem SMTP configurado, recuperação de senha e convites respondem um erro visível; sem FCM, o envio de push responde 503. Nada é simulado em produção.
- Buscar um termo muito comum continua caro, porque os resultados precisam ser ordenados por data. É um limite conhecido, descrito em `docs/decisions.md`.
- O conector para o produto de posts (publicação agendada de matérias como posts) ainda não está implementado: o produto é conectável pela API HTTP e nenhuma tela depende do conector. Ver [Ecossistema](#ecossistema).
- O cache de borda só existe no Workers: com `astro dev` as páginas não são guardadas.

## Tecnologia

Astro 5 · React 19 · Hono 4 · TypeScript (strict) · Cloudflare Workers + D1 (SQLite com FTS5) + R2 + Cron Triggers · Zod · Literata e Sofia Sans (fontes variáveis) · Vitest · Playwright · axe-core · Flutter

## Rodando localmente

Requisitos: Node 22+ e npm (Flutter só para o aplicativo). Nada é criado na Cloudflare: `wrangler dev --local` usa D1 e R2 locais.

```bash
npm ci
cp .dev.vars.example .dev.vars        # preencha o que for usar (SMTP, FCM)
npm run db:migrate:local              # aplica migrations/ no D1 local
npm run seed:demo                     # edição de demonstração (opcional): Gazeta do Vale, fictícia
npm run build && npx wrangler dev --local
```

O `seed:demo` cria a conta da editora de demonstração e **gera uma senha aleatória, impressa uma vez no terminal** (ou use `SEED_EMAIL` e `SEED_PASSWORD`). Todo o conteúdo da demonstração é fictício; as fotos têm créditos e licenças em `scripts/seed/demo-data.ts`. Sem o seed, o primeiro acesso é pelo cadastro em `/registrar`.

Para desenvolver com recarga: `npm run dev` (o cache de borda só existe no Workers, então no `astro dev` as páginas não são guardadas).

## Configuração (variáveis de ambiente)

Segredos entram por `wrangler secret put`, nunca pelo repositório. Os nomes estão em `.dev.vars.example`.

| Variável | Para quê |
|---|---|
| `APP_URL` | Endereço público; vai nos links dos e-mails. |
| `COOKIE_SECURE` | `1` em produção (HTTPS). |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE` (`tls`, `starttls`, `none`), `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | E-mail de recuperação de senha e convites, por socket TCP do Workers. |
| `FCM_PROJECT_ID`, `FCM_CLIENT_EMAIL`, `FCM_PRIVATE_KEY` | Conta de serviço do Firebase para enviar push. |

O seed também aceita `SEED_EMAIL` e `SEED_PASSWORD` para fixar as credenciais da editora de demonstração.

## Publicando na Cloudflare

1. `wrangler d1 create pautra-db` e `wrangler r2 bucket create pautra-media`; coloque o `database_id` em `wrangler.jsonc`.
2. `wrangler d1 migrations apply pautra-db --remote`.
3. `wrangler secret put SMTP_PASS` (e as demais da tabela acima); ajuste `APP_URL` e `COOKIE_SECURE=1` em `vars`.
4. `npm run build && wrangler deploy`. O cron de 1 minuto publica as matérias agendadas.

## API pública

A mesma API que alimenta o painel serve o portal público e o aplicativo Flutter, em `/api`. As leituras públicas passam pelo cache de borda e são limpas na publicação:

| Endpoint | Para quê |
|---|---|
| `GET /api/:newsroom/home` | Capa (manchete, destaques, colunas). |
| `GET /api/:newsroom/articles` | Matérias publicadas, com paginação por cursor. |
| `GET /api/:newsroom/articles/:slug` | Uma matéria. |
| `GET /api/:newsroom/search` | Busca com trechos destacados (FTS5). |
| `PUT /api/:newsroom/devices` | Cadastra um aparelho e as editorias assinadas para push. |

As rotas autenticadas do painel (auth, articles, newsroom, media, me) ficam sob o mesmo caminho base `/api`.

## Aplicativo Flutter

```bash
cd app
flutter pub get && flutter gen-l10n
flutter test
flutter run --dart-define=API_BASE=https://seu-portal --dart-define=NEWSROOM=seu-jornal \
  --dart-define=FIREBASE_API_KEY=... --dart-define=FIREBASE_APP_ID=... \
  --dart-define=FIREBASE_SENDER_ID=... --dart-define=FIREBASE_PROJECT_ID=...
```

Sem as quatro variáveis do Firebase o app roda normalmente e a aba Alertas avisa que não está disponível nesta versão. Builds de Android (APK/AAB) e iOS rodam no CI.

## O que isto valida

- Um fluxo de ponta a ponta real: cadastro → editoria → texto → publicar → a matéria aparece no portal e na busca; "Atualizar" fica desativado em "Sem mudanças a publicar".
- Recuperação de senha com e-mail de verdade entregue a um servidor SMTP local por `cloudflare:sockets`, link de uso único e sessões antigas encerradas.
- Um único cálculo de tempo de leitura (palavras ÷ 200, mínimo 1) no editor, no portal e no app.
- Cache de borda: a leitura seguinte à publicação já vem nova.
- Acessibilidade (axe, sem violações graves) e ausência de rolagem horizontal em 390, 768, 1366 e 1440 px; `prefers-reduced-motion` respeitado.

## Como testar

```bash
npm ci
npm run check         # tsc --noEmit + eslint
npm test              # 90 testes: unidade (SMTP, FCM, leitura, marcação, capa) + integração (API, D1, R2 em memória)
npm run test:e2e      # 15 testes Playwright com servidor, SMTP e FCM locais (scripts/stack.mjs)
npm run screenshots   # capturas/<tela>-<largura>.png em 4 larguras
npm run bench:d1      # linhas lidas antes e depois da otimização
cd app && flutter gen-l10n && flutter analyze && flutter test   # 16 testes
```

É o que o CI roda (`.github/workflows/ci.yml`).

## Leitura barata no D1 (medido)

`npm run bench:d1`, 2026-12-11, D1 local (Miniflare), 20 000 matérias no ar em 8 editorias. Linhas lidas por consulta (`meta.rows_read`):

| Consulta | Antes | Depois |
|---|---:|---:|
| Capa (12 mais recentes) | 60 000 | 26 |
| Editoria, página 20 | 25 000 | 15 |
| Matéria por endereço | 20 001 | 2 |
| Busca "ponte" (1 em 8 combina) | 25 000 | 10 000 |
| Busca "4242" (1 combina) | 20 004 | 4 |

"Antes" = sem índices, `SELECT *`, `OFFSET` e `LIKE`. "Depois" = índices `(jornal, situação, data DESC, id DESC)`, colunas explícitas, cursor `<data>.<id>` e FTS5. A busca por termo muito comum continua cara porque o resultado precisa ser ordenado por data; é um limite conhecido, descrito em `docs/decisions.md`.

## Decisões e referências

Tabela de referências, decisões e métricas de código antes/depois em [docs/decisions.md](docs/decisions.md).

## Ecossistema

Funciona completo sozinho. Não-integração justificada: pauta editorial não
tem fluxo de lead/cliente, então não há integração com o hub de conversa
(Ostiva) nem conector decorativo. O único fluxo real entre produtos é
distribuição: matéria publicada pode virar post agendado no produto de
posts (Crenvo). Hoje o produto é conectável pela API HTTP; esse conector
ainda não está implementado e nenhuma tela depende dele.

## Licença

[MIT](LICENSE). Contribuições: [CONTRIBUTING.md](CONTRIBUTING.md). Segurança: [SECURITY.md](SECURITY.md).

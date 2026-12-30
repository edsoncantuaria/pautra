# Pautra

[![License: MIT](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6)
![Cloudflare](https://img.shields.io/badge/Cloudflare-Workers%20%2B%20D1%20%2B%20R2-f38020)
![Flutter](https://img.shields.io/badge/Flutter-Android%20%2B%20iOS-02569B)

**[English](README.md)** · [Português](README.pt-BR.md) · [Español](README.es.md)

**A news portal, editorial panel and mobile app for local newspapers: the front page is assembled like a print layout mirror, and reading costs only a handful of database rows.**

Every newspaper gets its own portal at `/j/<newsroom>`, a "Mesa de pauta" (assignment desk) for the newsroom, with the article queue on the left and the front-page mirror on the right, and a Flutter app that reads the same public API. The panel interface is in Brazilian Portuguese (the target market); the portal and the app speak pt-BR, English and Spanish, and code, docs and tests are readable in English too.

![Mesa de pauta: article queue and front-page mirror](docs/assets/mesa-1440.png)

## What works today

- **Public portal** (Astro SSR at the edge): front page with lead, highlights and columns; section pages with cursor "load more"; article page with reading time, a 3:2 photo with focal point, drop cap and share/save; search with highlighted snippets (FTS5); per-newsroom RSS and sitemap. Portal language: pt-BR, en or es.
- **Editorial panel:** the queue (search and filters) and the front-page mirror (drag and drop, or keyboard-friendly "Publish to…"), an editor with title and dek at the top, autosave, a photo with focal point, a formatting bar and a scroll-synced side-by-side preview, a publishing agenda, per-section push and settings (portal, sections, team, newspapers). Destructive actions live in a ⋯ menu and ask for confirmation in an in-product modal.
- **Accounts:** sign-up, login, roles (owner, editor, reporter), e-mail invites and password recovery through a single-use link sent over SMTP. Without SMTP configured the route fails visibly; the token never reaches the browser.
- **Edge cache with invalidation:** public reads stay at the edge for 30 s, 60 s or 5 min (configurable) and are purged the moment something is published, unpublished, edited or the mirror changes.
- **Per-section push (FCM HTTP v1):** one topic per section (`<newsroom>__<section>`), at most 3 sends per section per day, reader counts per section.
- **Interface:** warm paper background, double typographic rules and a plum accent; Literata + Sofia Sans served locally; [Bootstrap Icons](public/licenses/bootstrap-icons-MIT.txt). Collapsible side navigation in the panel and a bottom bar on phones; the landing has an illustrative bench that moves a story from the queue to the front page and the RSS feed.
- **Flutter app** (`app/`): front page by section with search, article view, favorites stored on the device, offline reading of opened articles, share and per-section alerts. EN (default), pt-BR and ES.

<table>
  <tr>
    <td><img src="docs/assets/editor-1440.png" alt="Editor with side-by-side preview"></td>
    <td><img src="docs/assets/portal-home-1440.png" alt="Portal front page"></td>
  </tr>
  <tr>
    <td><img src="docs/assets/agenda-1440.png" alt="Publishing agenda"></td>
    <td><img src="docs/assets/push-1440.png" alt="Push notifications"></td>
  </tr>
</table>

On mobile:

<img src="docs/assets/mesa-390.png" alt="Desk on mobile" width="220"> <img src="docs/assets/editor-390.png" alt="Editor on mobile" width="220"> <img src="docs/assets/portal-home-390.png" alt="Portal on mobile" width="220">

## What it is not

- The editorial panel interface is in Brazilian Portuguese only; the public portal and the Flutter app are the multilingual parts (pt-BR, en, es).
- Without SMTP configured, password recovery and invites return a visible error; without FCM, sending push returns 503. Nothing is simulated in production.
- Searching a very common term stays expensive, because results must be sorted by date. This is a known limit, described in `docs/decisions.md`.
- The connector to the posts product (scheduled publication of articles as posts) is not implemented yet: the product is connectable through the HTTP API, and no screen depends on the connector. See [Ecosystem](#ecosystem).
- The edge cache only exists on Workers: with `astro dev` pages are not stored.

## Stack

Astro 5 · React 19 · Hono 4 · TypeScript (strict) · Cloudflare Workers + D1 (SQLite with FTS5) + R2 + Cron Triggers · Zod · Literata and Sofia Sans (variable fonts) · Vitest · Playwright · axe-core · Flutter

## Running it locally

Requirements: Node 22+ and npm (Flutter only for the app). Nothing is created on Cloudflare: `wrangler dev --local` uses a local D1 and R2.

```bash
npm ci
cp .dev.vars.example .dev.vars        # fill what you need (SMTP, FCM)
npm run db:migrate:local              # applies migrations/ to the local D1
npm run seed:demo                     # demo edition (optional): "Gazeta do Vale", fictional
npm run build && npx wrangler dev --local
```

`seed:demo` creates the demo editor account and **generates a random password, printed once in the terminal** (or set `SEED_EMAIL` and `SEED_PASSWORD`). All demo content is fictional; photo credits and licenses are in `scripts/seed/demo-data.ts`. Without the seed, sign up at `/registrar`.

For hot reload use `npm run dev` (edge cache only exists on Workers, so `astro dev` does not store pages).

## Configuration (environment variables)

Secrets go through `wrangler secret put`, never the repository. Names are listed in `.dev.vars.example`.

| Variable | Purpose |
|---|---|
| `APP_URL` | Public address, used in e-mail links. |
| `COOKIE_SECURE` | `1` in production (HTTPS). |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE` (`tls`, `starttls`, `none`), `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | Password recovery and invite e-mails, over a Workers TCP socket. |
| `FCM_PROJECT_ID`, `FCM_CLIENT_EMAIL`, `FCM_PRIVATE_KEY` | Firebase service account used to send push. |

The seed also accepts `SEED_EMAIL` and `SEED_PASSWORD` to pin the demo editor's credentials.

## Deploying to Cloudflare

1. `wrangler d1 create pautra-db` and `wrangler r2 bucket create pautra-media`; put the `database_id` in `wrangler.jsonc`.
2. `wrangler d1 migrations apply pautra-db --remote`.
3. `wrangler secret put SMTP_PASS` (and the others above); set `APP_URL` and `COOKIE_SECURE=1` in `vars`.
4. `npm run build && wrangler deploy`. The 1-minute cron publishes scheduled articles.

## Public API

The same API that powers the panel serves the public portal and the Flutter app, under `/api`. Public reads go through the edge cache and are purged on publish:

| Endpoint | Purpose |
|---|---|
| `GET /api/:newsroom/home` | Front page (lead, highlights, columns). |
| `GET /api/:newsroom/articles` | Published articles, with cursor pagination. |
| `GET /api/:newsroom/articles/:slug` | One article. |
| `GET /api/:newsroom/search` | Search with highlighted snippets (FTS5). |
| `PUT /api/:newsroom/devices` | Registers a device and its section subscriptions for push. |

Authenticated routes for the panel (auth, articles, newsroom, media, me) live under the same `/api` base path.

## Flutter app

```bash
cd app
flutter pub get && flutter gen-l10n
flutter test
flutter run --dart-define=API_BASE=https://your-portal --dart-define=NEWSROOM=your-newsroom \
  --dart-define=FIREBASE_API_KEY=... --dart-define=FIREBASE_APP_ID=... \
  --dart-define=FIREBASE_SENDER_ID=... --dart-define=FIREBASE_PROJECT_ID=...
```

Without the four Firebase values the app runs normally and the Alerts tab says alerts are not available in this build. Android (APK/AAB) and iOS builds run in CI.

## What it validates

- A real end-to-end flow: sign up → section → write → publish → the article shows up on the portal and in search; "Atualizar" (Update) stays disabled on "Sem mudanças a publicar" (no changes to publish).
- Password recovery with a real e-mail delivered to a local SMTP server over `cloudflare:sockets`, a single-use link, and older sessions ended.
- A single reading-time calculation (words ÷ 200, minimum 1) in the editor, the portal and the app.
- Edge cache: the read right after publishing already returns fresh content.
- Accessibility (axe, no serious violations) and no horizontal scroll at 390, 768, 1366 and 1440 px; `prefers-reduced-motion` respected.

## How to test

```bash
npm ci
npm run check         # tsc --noEmit + eslint
npm test              # 90 tests: unit (SMTP, FCM, reading, markup, front page) + integration (API, in-memory D1/R2)
npm run test:e2e      # 15 Playwright tests with a local server, SMTP and FCM (scripts/stack.mjs)
npm run screenshots   # capturas/<screen>-<width>.png at 4 widths
npm run bench:d1      # rows read before and after the optimization
cd app && flutter gen-l10n && flutter analyze && flutter test   # 16 tests
```

This is what CI runs (`.github/workflows/ci.yml`).

## Cheap reads on D1 (measured)

`npm run bench:d1`, 2026-12-11, local D1 (Miniflare), 20,000 published articles across 8 sections. Rows read per query (`meta.rows_read`):

| Query | Before | After |
|---|---:|---:|
| Front page (12 latest) | 60,000 | 26 |
| Section, page 20 | 25,000 | 15 |
| Article by slug | 20,001 | 2 |
| Search "ponte" (1 in 8 match) | 25,000 | 10,000 |
| Search "4242" (1 match) | 20,004 | 4 |

"Before" = no indexes, `SELECT *`, `OFFSET` and `LIKE`. "After" = `(newsroom, status, date DESC, id DESC)` indexes, explicit columns, a `<date>.<id>` cursor and FTS5. Searching a very common term stays expensive because results must be sorted by date; this known limit is described in `docs/decisions.md`.

## Decisions and references

Reference table, decisions and before/after code metrics: [docs/decisions.md](docs/decisions.md).

## Ecosystem

Works complete on its own. Deliberate non-integration: an editorial assignment desk has no lead/customer flow, so there is no integration with the conversation hub (Ostiva) and no decorative connector. The only real flow between products is distribution: a published article can become a scheduled post in the posts product (Crenvo). Today the product is connectable through the HTTP API; that connector is not implemented yet and no screen depends on it.

## License

[MIT](LICENSE). Contributing: [CONTRIBUTING.md](CONTRIBUTING.md). Security: [SECURITY.md](SECURITY.md).

# Pautra

[![License: MIT](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6)
![Cloudflare](https://img.shields.io/badge/Cloudflare-Workers%20%2B%20D1%20%2B%20R2-f38020)
![Flutter](https://img.shields.io/badge/Flutter-Android%20%2B%20iOS-02569B)

[English](README.md) · [Português](README.pt-BR.md) · **[Español](README.es.md)**

**Portal de noticias, panel editorial y aplicación para diarios y portales locales: la portada se arma como el espejo de una primera página, y la lectura cuesta apenas unas pocas filas de la base de datos.**

Cada diario tiene su propio portal en `/j/<newsroom>`, una "Mesa de pauta" (mesa de asignación) para la redacción, con la cola de artículos a la izquierda y el espejo de la portada a la derecha, y una aplicación Flutter que lee la misma API pública. La interfaz del panel está en portugués de Brasil (el mercado objetivo); el portal y la aplicación hablan pt-BR, inglés y español, y el código, la documentación y las pruebas se leen también en inglés.

![Mesa de pauta: cola de artículos y espejo de la portada](docs/assets/mesa-1440.png)

## Qué funciona hoy

- **Portal público** (Astro SSR en el edge): portada con titular, destacados y columnas; páginas de sección con "cargar más" por cursor; página de artículo con tiempo de lectura, foto 3:2 con punto focal, capitular y compartir/guardar; búsqueda con fragmentos destacados (FTS5); RSS y sitemap por diario. Idioma del portal: pt-BR, en o es.
- **Panel editorial:** la cola (búsqueda y filtros) y el espejo de la portada (arrastrar y soltar, o "Publicar en…" accesible con el teclado), un editor con título y bajada arriba, guardado automático, foto con punto focal, barra de formato y vista previa lado a lado sincronizada con el desplazamiento, agenda de publicaciones, push por sección y ajustes (portal, secciones, equipo, diarios). Las acciones destructivas viven en un menú ⋯ y piden confirmación en un modal del propio producto.
- **Cuentas:** registro, inicio de sesión, roles (propietario, editor, redactor), invitaciones por e-mail y recuperación de contraseña mediante un enlace de un solo uso enviado por SMTP. Sin SMTP configurado la ruta falla de forma visible; el token nunca llega al navegador.
- **Caché de edge con invalidación:** las lecturas públicas permanecen en el edge 30 s, 60 s o 5 min (configurable) y se purgan en el momento en que algo se publica, se despublica, se edita o cambia el espejo.
- **Push por sección (FCM HTTP v1):** un tema por sección (`<newsroom>__<section>`), como máximo 3 envíos por sección por día, conteos de lectores por sección.
- **Aplicación Flutter** (`app/`): portada por sección con búsqueda, vista de artículo, favoritos guardados en el dispositivo, lectura sin conexión de los artículos abiertos, compartir y alertas por sección. EN (predeterminado), pt-BR y ES.

<table>
  <tr>
    <td><img src="docs/assets/editor-1440.png" alt="Editor con vista previa lado a lado"></td>
    <td><img src="docs/assets/portal-home-1440.png" alt="Portada del portal"></td>
  </tr>
  <tr>
    <td><img src="docs/assets/agenda-1440.png" alt="Agenda de publicaciones"></td>
    <td><img src="docs/assets/push-1440.png" alt="Notificaciones push"></td>
  </tr>
</table>

En móvil:

<img src="docs/assets/mesa-390.png" alt="Mesa de pauta en móvil" width="220"> <img src="docs/assets/editor-390.png" alt="Editor en móvil" width="220"> <img src="docs/assets/portal-home-390.png" alt="Portal en móvil" width="220">

- **Interfaz:** fondo de papel cálido, filetes tipográficos dobles y acento ciruela; Literata + Sofia Sans servidas localmente; [Bootstrap Icons](public/licenses/bootstrap-icons-MIT.txt). Barra lateral plegable en el panel y barra inferior en el móvil; la portada del producto tiene una mesa ilustrativa que lleva la noticia de la pauta a la portada y al feed RSS.

## Qué no es

- La interfaz del panel editorial está solo en portugués de Brasil; el portal público y la aplicación Flutter son las partes multilingües (pt-BR, en, es).
- Sin SMTP configurado, la recuperación de contraseña y las invitaciones devuelven un error visible; sin FCM, el envío de push devuelve 503. Nada se simula en producción.
- Buscar un término muy común sigue resultando caro, porque los resultados deben ordenarse por fecha. Es un límite conocido, descrito en `docs/decisions.md`.
- El conector hacia el producto de posts (publicación programada de artículos como posts) aún no está implementado: el producto es conectable por la API HTTP y ninguna pantalla depende del conector. Ver [Ecosistema](#ecosistema).
- La caché de edge solo existe en Workers: con `astro dev` las páginas no se almacenan.

## Stack

Astro 5 · React 19 · Hono 4 · TypeScript (strict) · Cloudflare Workers + D1 (SQLite con FTS5) + R2 + Cron Triggers · Zod · Literata y Sofia Sans (fuentes variables) · Vitest · Playwright · axe-core · Flutter

## Ejecutar en local

Requisitos: Node 22+ y npm (Flutter solo para la aplicación). Nada se crea en Cloudflare: `wrangler dev --local` usa D1 y R2 locales.

```bash
npm ci
cp .dev.vars.example .dev.vars        # complete lo que necesite (SMTP, FCM)
npm run db:migrate:local              # aplica migrations/ en el D1 local
npm run seed:demo                     # edición de demostración (opcional): "Gazeta do Vale", ficticia
npm run build && npx wrangler dev --local
```

`seed:demo` crea la cuenta de la editora de demostración y **genera una contraseña aleatoria, impresa una sola vez en la terminal** (o use `SEED_EMAIL` y `SEED_PASSWORD`). Todo el contenido de demostración es ficticio; los créditos y licencias de las fotos están en `scripts/seed/demo-data.ts`. Sin el seed, el registro se hace en `/registrar`.

Para desarrollar con recarga: `npm run dev` (la caché de edge solo existe en Workers, así que con `astro dev` las páginas no se almacenan).

## Configuración (variables de entorno)

Los secretos entran con `wrangler secret put`, nunca en el repositorio. Los nombres están en `.dev.vars.example`.

| Variable | Para qué |
|---|---|
| `APP_URL` | Dirección pública; se usa en los enlaces de los e-mails. |
| `COOKIE_SECURE` | `1` en producción (HTTPS). |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE` (`tls`, `starttls`, `none`), `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | E-mails de recuperación de contraseña e invitaciones, por socket TCP de Workers. |
| `FCM_PROJECT_ID`, `FCM_CLIENT_EMAIL`, `FCM_PRIVATE_KEY` | Cuenta de servicio de Firebase para enviar push. |

El seed también acepta `SEED_EMAIL` y `SEED_PASSWORD` para fijar las credenciales de la editora de demostración.

## Despliegue en Cloudflare

1. `wrangler d1 create pautra-db` y `wrangler r2 bucket create pautra-media`; coloque el `database_id` en `wrangler.jsonc`.
2. `wrangler d1 migrations apply pautra-db --remote`.
3. `wrangler secret put SMTP_PASS` (y los demás de la tabla anterior); ajuste `APP_URL` y `COOKIE_SECURE=1` en `vars`.
4. `npm run build && wrangler deploy`. El cron de 1 minuto publica los artículos programados.

## API pública

La misma API que alimenta el panel sirve el portal público y la aplicación Flutter, en `/api`. Las lecturas públicas pasan por la caché de edge y se purgan al publicar:

| Endpoint | Para qué |
|---|---|
| `GET /api/:newsroom/home` | Portada (titular, destacados, columnas). |
| `GET /api/:newsroom/articles` | Artículos publicados, con paginación por cursor. |
| `GET /api/:newsroom/articles/:slug` | Un artículo. |
| `GET /api/:newsroom/search` | Búsqueda con fragmentos destacados (FTS5). |
| `PUT /api/:newsroom/devices` | Registra un dispositivo y sus secciones suscritas para push. |

Las rutas autenticadas del panel (auth, articles, newsroom, media, me) viven bajo la misma ruta base `/api`.

## Aplicación Flutter

```bash
cd app
flutter pub get && flutter gen-l10n
flutter test
flutter run --dart-define=API_BASE=https://su-portal --dart-define=NEWSROOM=su-diario \
  --dart-define=FIREBASE_API_KEY=... --dart-define=FIREBASE_APP_ID=... \
  --dart-define=FIREBASE_SENDER_ID=... --dart-define=FIREBASE_PROJECT_ID=...
```

Sin los cuatro valores de Firebase la aplicación funciona con normalidad y la pestaña Alertas indica que las alertas no están disponibles en esta versión. Las compilaciones de Android (APK/AAB) e iOS corren en CI.

## Qué valida

- Un flujo real de punta a punta: registro → sección → texto → publicar → el artículo aparece en el portal y en la búsqueda; "Atualizar" (Actualizar) queda desactivado en "Sem mudanças a publicar" (sin cambios para publicar).
- Recuperación de contraseña con un e-mail real entregado a un servidor SMTP local por `cloudflare:sockets`, enlace de un solo uso y sesiones anteriores cerradas.
- Un único cálculo de tiempo de lectura (palabras ÷ 200, mínimo 1) en el editor, el portal y la aplicación.
- Caché de edge: la lectura inmediatamente posterior a la publicación ya devuelve contenido fresco.
- Accesibilidad (axe, sin violaciones graves) y ausencia de desplazamiento horizontal en 390, 768, 1366 y 1440 px; `prefers-reduced-motion` respetado.

## Cómo probar

```bash
npm ci
npm run check         # tsc --noEmit + eslint
npm test              # 90 pruebas: unitarias (SMTP, FCM, lectura, marcado, portada) + integración (API, D1/R2 en memoria)
npm run test:e2e      # 15 pruebas Playwright con servidor, SMTP y FCM locales (scripts/stack.mjs)
npm run screenshots   # capturas/<pantalla>-<ancho>.png en 4 anchos
npm run bench:d1      # filas leídas antes y después de la optimización
cd app && flutter gen-l10n && flutter analyze && flutter test   # 16 pruebas
```

Es lo que corre el CI (`.github/workflows/ci.yml`).

## Lecturas baratas en D1 (medido)

`npm run bench:d1`, 2026-12-11, D1 local (Miniflare), 20 000 artículos publicados en 8 secciones. Filas leídas por consulta (`meta.rows_read`):

| Consulta | Antes | Después |
|---|---:|---:|
| Portada (12 más recientes) | 60 000 | 26 |
| Sección, página 20 | 25 000 | 15 |
| Artículo por slug | 20 001 | 2 |
| Búsqueda "ponte" (1 de cada 8 coincide) | 25 000 | 10 000 |
| Búsqueda "4242" (1 coincide) | 20 004 | 4 |

"Antes" = sin índices, `SELECT *`, `OFFSET` y `LIKE`. "Después" = índices `(newsroom, status, date DESC, id DESC)`, columnas explícitas, cursor `<date>.<id>` y FTS5. La búsqueda de un término muy común sigue siendo cara porque los resultados deben ordenarse por fecha; este límite conocido está descrito en `docs/decisions.md`.

## Decisiones y referencias

Tabla de referencias, decisiones y métricas de código antes/después en [docs/decisions.md](docs/decisions.md).

## Ecosistema

Funciona completo por sí solo. No integración justificada: la pauta editorial no
tiene flujo de lead/cliente, así que no hay integración con el hub de conversación
(Ostiva) ni conector decorativo. El único flujo real entre productos es la
distribución: un artículo publicado puede convertirse en un post programado en el
producto de posts (Crenvo). Hoy el producto es conectable por la API HTTP; ese
conector aún no está implementado y ninguna pantalla depende de él.

## Licencia

[MIT](LICENSE). Contribuciones: [CONTRIBUTING.md](CONTRIBUTING.md). Seguridad: [SECURITY.md](SECURITY.md).

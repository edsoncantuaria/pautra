// Gera capturas/<tela>-<largura>.png nas quatro larguras, com servidor próprio (build, banco de demonstração e dobles de SMTP/FCM).
import { spawn, spawnSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { chromium } from '@playwright/test';

const PORT = Number(process.env.SHOTS_PORT ?? 4400);
const BASE = `http://127.0.0.1:${PORT}`;
const WIDTHS = [390, 768, 1366, 1440];
const EMAIL = process.env.E2E_EMAIL ?? 'redacao@gazeta.example';
const PASSWORD = process.env.E2E_PASSWORD ?? 'Gazeta-e2e-2026';
const PORTAL = '/j/gazeta-do-vale';

const prepared = spawnSync('node', ['scripts/prepare-e2e.mjs'], { stdio: 'inherit' });
if (prepared.status !== 0) process.exit(prepared.status ?? 1);

const server = spawn('node', ['scripts/stack.mjs', String(PORT)], { stdio: 'ignore' });
const stop = () => server.kill('SIGTERM');
process.on('exit', stop);
process.on('SIGINT', () => process.exit(130));

async function waitReady() {
  for (let i = 0; i < 120; i += 1) {
    try {
      if ((await fetch(`${BASE}/`)).ok) return;
    } catch {
      /* ainda subindo */
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error('O servidor local não respondeu em 60 s.');
}

async function firstArticle(page, search) {
  const res = await page.request.get(`${BASE}/api/articles?q=${encodeURIComponent(search)}`);
  const { items } = await res.json();
  return items[0];
}

/** [nome, caminho (ou função que o descobre), precisa de sessão, página inteira] */
const SCREENS = [
  ['landing', async () => '/', false, true],
  ['entrar', async () => '/entrar', false, false],
  ['registrar', async () => '/registrar', false, false],
  ['recuperar', async () => '/recuperar', false, false],
  ['portal-home', async () => PORTAL, false, true],
  ['portal-editoria', async () => `${PORTAL}/editoria/cidade`, false, true],
  ['portal-busca', async () => `${PORTAL}/busca?q=ponte`, false, true],
  ['portal-materia', async (page) => {
    const home = await (await page.request.get(`${BASE}/api/public/gazeta-do-vale/home`)).json();
    return `${PORTAL}/materia/${(home.slots.manchete ?? home.latest[0]).slug}`;
  }, false, true],
  ['mesa', async () => '/painel', true, false],
  ['editor', async (page) => `/painel/editor/${(await firstArticle(page, 'ponte')).id}`, true, false],
  ['agenda', async () => '/painel/agenda', true, false],
  ['push', async () => '/painel/push', true, false],
  ['ajustes', async () => '/painel/ajustes', true, false],
];

const OUT = process.env.SHOTS_DIR ?? 'capturas';
mkdirSync(OUT, { recursive: true });
await waitReady();
const browser = await chromium.launch();
try {
  for (const width of WIDTHS) {
    const context = await browser.newContext({ viewport: { width, height: width < 800 ? 844 : 900 }, reducedMotion: 'reduce', locale: 'pt-BR' });
    const page = await context.newPage();
    const login = await page.request.post(`${BASE}/api/auth/login`, { data: { email: EMAIL, password: PASSWORD }, headers: { origin: BASE } });
    if (!login.ok()) throw new Error(`Login da edição de demonstração falhou (${login.status()}).`);
    for (const [name, resolve, , full] of SCREENS) {
      await page.goto(`${BASE}${await resolve(page)}`);
      await page.waitForLoadState('networkidle');
      // Rola ate o fim e volta: imagens lazy abaixo da dobra carregam antes da captura.
      await page.evaluate(async () => {
        const step = window.innerHeight;
        for (let y = 0; y < document.documentElement.scrollHeight; y += step) {
          window.scrollTo(0, y);
          await new Promise((r) => setTimeout(r, 120));
        }
        window.scrollTo(0, 0);
      });
      await page.waitForLoadState('networkidle');
      await page.waitForTimeout(400);
      await page.screenshot({ path: `${OUT}/${name}-${width}.png`, fullPage: full || width < 800 });
    }
    await context.close();
  }
} finally {
  await browser.close();
  stop();
  await new Promise((r) => setTimeout(r, 1500));
  spawnSync('node', ['scripts/tidy-generated.mjs']);
}

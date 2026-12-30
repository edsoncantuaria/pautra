import AxeBuilder from '@axe-core/playwright';
import { expect } from '@playwright/test';
import { loginAs, test } from './helpers';

const WIDTHS = [390, 768, 1366, 1440];
const PUBLIC = ['/', '/entrar', '/registrar', '/recuperar', '/j/gazeta-do-vale', '/j/gazeta-do-vale/editoria/cidade', '/j/gazeta-do-vale/busca?q=ponte'];
const PANEL = ['/painel', '/painel/agenda', '/painel/push', '/painel/ajustes'];

for (const width of WIDTHS) {
  test(`sem rolagem horizontal e sem violações graves de acessibilidade em ${width}px`, async ({ page }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width, height: width < 800 ? 844 : 900 });
    const check = async (path: string): Promise<void> => {
      await page.goto(path);
      await page.waitForLoadState('networkidle');
      const overflow = await page.evaluate(() =>
        Math.max(...[document.documentElement, ...document.querySelectorAll('.shell-body, .ed-form, .ed-prev')].map((el) => el.scrollWidth - el.clientWidth)),
      );
      expect(overflow, `${path} estoura a largura`).toBeLessThanOrEqual(1);
      const result = await new AxeBuilder({ page }).analyze();
      const bad = result.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
      expect(bad.map((v) => `${v.id}: ${v.nodes[0]?.target.join(' ')}`), path).toEqual([]);
    };
    for (const path of PUBLIC) await check(path);
    await loginAs(page);
    for (const path of PANEL) await check(path);
    await check('/painel/editor/novo');
  });
}

test('animações respeitam prefers-reduced-motion', async ({ browser }) => {
  const context = await browser.newContext({ reducedMotion: 'reduce' });
  const page = await context.newPage();
  await page.goto('/');
  await expect(page.locator('.rv').first()).toHaveClass(/in/);
  await expect(page.locator('.rv').first()).toHaveCSS('opacity', '1');
  await expect(page.locator('.rv').first()).toHaveCSS('transition-duration', '0s');
  await page.getByRole('button', { name: 'Publicar agora' }).first().click();
  await expect(page.locator('.bn-slot-t').first()).toHaveCSS('animation-name', 'none');
  await context.close();
});

test('espelho: retirar do ar limpa o cache da home e a leitura seguinte já vem nova', async ({ page, request }) => {
  await loginAs(page);
  const origin = { origin: 'http://127.0.0.1:4333' };
  const home = await request.get('/j/gazeta-do-vale');
  expect(home.status()).toBe(200);
  expect((await request.get('/j/gazeta-do-vale')).headers()['x-cache']).toBe('HIT');
  const { items } = (await (await page.request.get('/api/articles?q=Cooperativa')).json()) as { items: { id: string; title: string }[] };
  const target = items[0];
  expect(target).toBeTruthy();
  expect(await (await request.get('/j/gazeta-do-vale')).text()).toContain(target?.title.slice(0, 20) ?? '');
  const out = await page.request.post(`/api/articles/${target?.id}/unpublish`, { data: {}, headers: origin });
  expect(out.ok()).toBe(true);
  const after = await request.get('/j/gazeta-do-vale');
  expect(after.headers()['x-cache']).toBe('MISS');
  expect(await after.text()).not.toContain(target?.title ?? '');
});

test('landing segue a ordem do espelho e a bancada leva a matéria à capa e ao feed', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('main h1, main h2, footer h2')).toHaveText([
    'A pauta vira capa no mesmo clique.',
    'Na pauta da edição de exemplo',
    'Da pauta à capa e ao RSS',
    'Onde publica',
    'Dentro do painel',
    'A próxima edição começa na pauta.',
  ]);
  await expect(page.getByText('Exemplo ilustrativo')).toBeVisible();
  await page.getByRole('button', { name: 'Publicar agora' }).first().click();
  await expect(page.locator('.bn-slot.s-manchete')).toContainText('Ponte do Rio Pardo');
  await expect(page.locator('.bn-rss')).toContainText('Ponte do Rio Pardo');
});

test('barra lateral: ordem dos itens, recolher e menu da conta', async ({ page }) => {
  await loginAs(page);
  const items = page.locator('.side .side-new, .side-nav a');
  await expect(items).toHaveCount(5);
  expect(await items.evaluateAll((els) => els.map((el) => el.getAttribute('aria-label')))).toEqual(['Nova matéria', 'Mesa de pauta', 'Agenda', 'Push', 'Ajustes']);
  await expect(page.locator('.side')).toHaveCSS('width', '224px');
  await page.getByRole('button', { name: 'Recolher a barra lateral' }).click();
  await expect(page.locator('.side')).toHaveCSS('width', '56px');
  await page.locator('.side').getByRole('button', { name: /^Conta de / }).click();
  await expect(page.getByRole('menuitem')).toHaveText(['Ver o portal', 'Sair']);
});

test('modal trava a rolagem, fecha no Esc e devolve o foco', async ({ page }) => {
  await loginAs(page);
  const trigger = page.locator('.q-item', { has: page.locator('.st-live') }).first().getByRole('button', { name: /^Ações de/ });
  await trigger.click();
  await page.getByRole('menuitem', { name: 'Retirar do ar…' }).click();
  await expect(page.getByRole('alertdialog')).toBeVisible();
  await expect(page.locator('html')).toHaveClass(/locked/);
  await expect(page.locator('.shell-body')).toHaveCSS('overflow', 'hidden');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('alertdialog')).toHaveCount(0);
  await expect(page.locator('html')).not.toHaveClass(/locked/);
  await expect(trigger).toBeFocused();
});

test('falha de rede mostra "Tentar novamente" sem deslogar', async ({ page }) => {
  await loginAs(page);
  await page.route('**/api/articles**', (route) => route.abort());
  await page.goto('/painel');
  const retry = page.getByRole('button', { name: 'Tentar novamente' });
  await expect(retry).toBeVisible();
  await expect(page).toHaveURL(/\/painel$/);
  await page.unroute('**/api/articles**');
  await retry.click();
  await expect(page.locator('.q-item').first()).toBeVisible();
});

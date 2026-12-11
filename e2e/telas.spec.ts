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
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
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
  const duration = await page.evaluate(() => getComputedStyle(document.querySelector('.odo-d > span') as Element).transitionDuration);
  expect(parseFloat(duration)).toBeLessThan(0.01);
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

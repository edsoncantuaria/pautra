import { type APIRequestContext, type Page, expect, test as base } from '@playwright/test';

export const CONTROL = 'http://127.0.0.1:4334';
export const EDITOR = { email: process.env.E2E_EMAIL ?? 'redacao@gazeta.example', password: process.env.E2E_PASSWORD ?? 'Gazeta-e2e-2026' };
export const PASSWORD = 'Senha-nova-2026';

let counter = 0;
export const uniqueEmail = (): string => `e2e-${Date.now()}-${(counter += 1)}@jornal.test`;

export async function loginAs(page: Page, who = EDITOR): Promise<void> {
  await page.goto('/entrar');
  await page.getByLabel('E-mail').fill(who.email);
  await page.getByLabel('Senha', { exact: true }).fill(who.password);
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page).toHaveURL(/\/painel/);
}

export async function registerNewsroom(page: Page, newsroom: string): Promise<string> {
  const email = uniqueEmail();
  await page.goto('/registrar');
  await page.getByLabel('Seu nome').fill('Marina Teixeira');
  await page.getByLabel('Nome do jornal ou portal').fill(newsroom);
  await page.getByLabel('E-mail').fill(email);
  await page.getByLabel('Senha', { exact: true }).fill(PASSWORD);
  await page.getByLabel(/Li e aceito/).check();
  await page.getByRole('button', { name: 'Criar conta' }).click();
  await expect(page).toHaveURL(/\/painel/);
  await page.waitForLoadState('load'); // a navegação ao painel precisa terminar antes de qualquer goto do teste
  return email;
}

export async function lastMail(request: APIRequestContext, to: string): Promise<{ subject: string; text: string }> {
  for (let i = 0; i < 20; i += 1) {
    const mails = (await (await request.get(`${CONTROL}/mail?to=${encodeURIComponent(to)}`)).json()) as { subject: string; text: string }[];
    const last = mails.at(-1);
    if (last) return last;
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Nenhum e-mail chegou para ${to}`);
}

let octet = 1;
/** Cada teste chega de um IP próprio: os limites de tentativas valem por IP e não podem vazar entre testes. */
export const fakeIp = (): string => `10.${(octet += 1) % 250}.${Math.floor(Date.now() / 1000) % 250}.7`;

export const test = base.extend({
  context: async ({ context }, use) => {
    await context.setExtraHTTPHeaders({ 'cf-connecting-ip': fakeIp() });
    await use(context);
  },
});

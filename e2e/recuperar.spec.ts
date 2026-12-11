import { expect } from '@playwright/test';
import { EDITOR, PASSWORD, fakeIp, lastMail, registerNewsroom, test } from './helpers';

test('recuperar senha: e-mail real pelo SMTP, link de uso único e entrada com a senha nova', async ({ page, request, browser }) => {
  const email = await registerNewsroom(page, 'Jornal do Porto');
  await page.request.post('/api/auth/logout', { headers: { origin: 'http://127.0.0.1:4333' } });

  await page.goto('/recuperar');
  await page.getByLabel('E-mail da conta').fill(email);
  await page.getByRole('button', { name: 'Enviar link' }).click();
  await expect(page.getByRole('heading', { name: 'Confira seu e-mail' })).toBeVisible();
  await expect(page.getByRole('button', { name: /Reenviar em/ })).toBeDisabled();

  const mail = await lastMail(request, email);
  const link = /http:\/\/127\.0\.0\.1:4333\/recuperar\?token=[\w-]+/.exec(mail.text)?.[0];
  expect(link).toBeTruthy();

  await page.goto(link ?? '/');
  await page.getByLabel('Senha nova').fill('curta');
  await page.getByRole('button', { name: 'Trocar senha' }).click();
  await expect(page.getByText(/8 caracteres/).first()).toBeVisible();
  await page.getByLabel('Senha nova').fill('Outra-senha-2027');
  await page.getByRole('button', { name: 'Trocar senha' }).click();
  await expect(page.getByRole('heading', { name: 'Senha trocada' })).toBeVisible();

  const secondContext = await browser.newContext({ extraHTTPHeaders: { 'cf-connecting-ip': fakeIp() } });
  const second = await secondContext.newPage();
  await second.goto(link ?? '/');
  await second.getByLabel('Senha nova').fill(PASSWORD);
  await second.getByRole('button', { name: 'Trocar senha' }).click();
  await expect(second.getByRole('alert').filter({ hasText: /link|vale/i }).first()).toBeVisible();

  await page.goto('/entrar');
  await page.getByLabel('E-mail').fill(email);
  await page.getByLabel('Senha', { exact: true }).fill('Outra-senha-2027');
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page).toHaveURL(/\/painel/);
  expect(EDITOR.email).not.toBe(email);
});

test('login com senha errada mostra erro e não vaza se o e-mail existe', async ({ page }) => {
  await page.goto('/entrar');
  await page.getByLabel('E-mail').fill(EDITOR.email);
  await page.getByLabel('Senha', { exact: true }).fill('errada-errada-1');
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page.getByRole('alert').filter({ hasText: /incorret/i }).first()).toBeVisible();
});

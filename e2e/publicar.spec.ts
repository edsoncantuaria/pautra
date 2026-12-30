import { expect } from '@playwright/test';
import { PASSWORD, loginAs, registerNewsroom, test } from './helpers';

test('cria o jornal, escreve, publica e a matéria aparece no portal', async ({ page, context }) => {
  await registerNewsroom(page, 'Diário da Serra');
  await expect(page.getByRole('heading', { name: 'Mesa de pauta' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'A fila está vazia' })).toBeVisible();

  await page.goto('/painel/ajustes');
  await page.getByRole('tab', { name: 'Editorias' }).click();
  await page.getByLabel('Nova editoria').fill('Cidade');
  await page.getByRole('button', { name: 'Adicionar' }).click();
  await expect(page.getByText('/editoria/cidade')).toBeVisible();

  await page.goto('/painel/editor/novo');
  const publish = page.getByRole('button', { name: 'Publicar', exact: true });
  await page.getByLabel('Título', { exact: true }).fill('Prefeitura abre inscrições para a feira do livro');
  await page.getByLabel('Linha fina').fill('Evento acontece na praça central e reúne vinte autores da região.');
  await page.getByLabel('Editoria').click();
  await page.getByRole('option', { name: 'Cidade' }).click();
  await page.getByRole('textbox', { name: 'Texto' }).fill('A feira acontece no primeiro fim de semana do mês.\n\n### Programação\n\nOficinas, lançamentos e **conversas** abertas.');
  await expect(page.getByText('Tudo salvo')).toBeVisible({ timeout: 8000 });
  await expect(page.locator('.prev-card')).toContainText('Prefeitura abre inscrições');
  await publish.click();
  await expect(page.getByText('No ar.').first()).toBeVisible();

  const atualizar = page.getByRole('button', { name: 'Atualizar' });
  await expect(atualizar).toBeDisabled();
  await expect(page.getByText('Sem mudanças a publicar')).toBeVisible();
  await page.getByLabel('Título', { exact: true }).fill('Prefeitura abre inscrições para a Feira do Livro');
  await expect(atualizar).toBeEnabled();
  await atualizar.click();
  await expect(page.getByText('Matéria atualizada no ar')).toBeVisible();

  const portal = await context.newPage();
  await portal.goto('/j/diario-da-serra');
  await expect(portal.getByRole('heading', { name: 'Prefeitura abre inscrições para a Feira do Livro' }).first()).toBeVisible();
  await portal.goto('/j/diario-da-serra/busca?q=feira');
  await expect(portal.locator('mark').first()).toBeVisible();
});

test('tempo de leitura é o mesmo no editor e no portal', async ({ page, context }) => {
  await registerNewsroom(page, 'Folha do Planalto');
  await page.goto('/painel/ajustes');
  await page.getByRole('tab', { name: 'Editorias' }).click();
  await page.getByLabel('Nova editoria').fill('Política');
  await page.getByRole('button', { name: 'Adicionar' }).click();
  await expect(page.getByText('/editoria/politica')).toBeVisible();
  await page.goto('/painel/editor/novo');
  await page.getByLabel('Título', { exact: true }).fill('Câmara discute orçamento do próximo ano');
  await page.getByLabel('Linha fina').fill('Votação está marcada para a próxima terça-feira.');
  await page.getByLabel('Editoria').click();
  await page.getByRole('option', { name: 'Política' }).click();
  const body = Array.from({ length: 450 }, (_, i) => `palavra${i}`).join(' ');
  await page.getByRole('textbox', { name: 'Texto' }).fill(body);
  await expect(page.getByText('450 palavras · 3 min de leitura')).toBeVisible();
  await page.getByRole('button', { name: 'Publicar', exact: true }).click();
  await expect(page.getByText('No ar.').first()).toBeVisible();
  const portal = await context.newPage();
  await portal.goto('/j/folha-do-planalto');
  await expect(portal.getByText('3 min').first()).toBeVisible();
});

test('login, cria, edita e publica a matéria, e o leitor a encontra no portal', async ({ page, context }) => {
  const email = await registerNewsroom(page, 'Gazeta da Ladeira');
  await expect(page.getByRole('heading', { name: 'Mesa de pauta' })).toBeVisible(); // o painel terminou de carregar
  await page.request.post('/api/auth/logout', { headers: { origin: 'http://127.0.0.1:4333' } });
  await loginAs(page, { email, password: PASSWORD });
  // Sem nenhuma editoria, o editor oferece criar a primeira sem perder o que já foi escrito.
  const { items } = (await (await page.request.get('/api/newsroom/categories')).json()) as { items: { id: string }[] };
  for (const { id } of items) await page.request.delete(`/api/newsroom/categories/${id}`, { headers: { origin: 'http://127.0.0.1:4333' } });

  await page.goto('/painel/editor/novo');
  await page.getByLabel('Nome da primeira editoria').fill('Cidade');
  await page.getByLabel('Título', { exact: true }).fill('Mercado municipal muda de horário');
  await page.getByRole('button', { name: 'Criar editoria' }).click();
  await expect(page.getByLabel('Editoria', { exact: true })).toContainText('Cidade');
  await expect(page.getByLabel('Título', { exact: true })).toHaveValue('Mercado municipal muda de horário');
  await page.getByLabel('Linha fina').fill('Bancas passam a abrir uma hora mais cedo aos sábados.');
  await page.getByRole('textbox', { name: 'Texto' }).fill('A mudança vale a partir deste mês.');
  await expect(page.getByText('Tudo salvo')).toBeVisible({ timeout: 8000 });

  await page.reload();
  await page.getByLabel('Título', { exact: true }).fill('Mercado municipal muda o horário de sábado');
  await expect(page.getByText('Tudo salvo')).toBeVisible({ timeout: 8000 });
  await page.getByRole('button', { name: 'Publicar', exact: true }).click();
  await expect(page.getByText('No ar.').first()).toBeVisible();

  const reader = await context.newPage();
  await reader.goto('/j/gazeta-da-ladeira');
  await reader.getByRole('link', { name: /Mercado municipal muda o horário de sábado/ }).first().click();
  await expect(reader.getByText('A mudança vale a partir deste mês.')).toBeVisible();
});

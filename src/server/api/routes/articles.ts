import { Hono } from 'hono';
import { articleInput, publishInput, scheduleInput, statusInput } from '../../../lib/validation';
import { purge } from '../../cache';
import { createArticle, deleteArticle, getArticle, getArticleRow, listQueue, updateArticle } from '../../content/articles';
import { publishArticle, scheduleArticle, setDraftStatus, unpublishArticle } from '../../content/publishing';
import type { Touched } from '../../content/publishing';
import { forbidden, notFound } from '../../errors';
import { type AppEnv, type Ctx } from '../context';
import { body, requireRole } from '../middleware';

export const articleRoutes = new Hono<AppEnv>();
articleRoutes.use('*', requireRole());

const origin = (c: Ctx): string => new URL(c.req.url).origin;

/** Repórter só mexe em matéria própria que ainda não foi ao ar; editor e dono mexem em qualquer uma. */
async function assertCanEdit(c: Ctx, id: string): Promise<void> {
  const { session } = c.var;
  if (session.role !== 'reporter') return;
  const row = await getArticleRow(c.env.DB, session.newsroom.id, id);
  if (!row) throw notFound('Matéria');
  if (row.author_id !== session.userId || row.status === 'published') throw forbidden('Repórteres editam só as próprias matérias que ainda não foram ao ar.');
}

async function purgeFor(c: Ctx, touched: Touched): Promise<void> {
  await purge(c.var.deps.cache(), origin(c), [touched]);
}

articleRoutes.get('/', async (c) => {
  const q = (c.req.query('q') ?? '').trim().slice(0, 80);
  return c.json({ items: await listQueue(c.env.DB, c.var.session.newsroom.id, q, c.var.deps.now()) });
});

articleRoutes.get('/:id', async (c) => c.json(await getArticle(c.env.DB, c.var.session.newsroom.id, c.req.param('id'))));

articleRoutes.post('/', async (c) => {
  const { session } = c.var;
  const input = await body(c, articleInput);
  const authorId = session.role === 'reporter' ? session.userId : (input.authorId ?? session.userId);
  const id = await createArticle(c.env.DB, session.newsroom.id, { ...input, authorId }, c.var.deps.now());
  return c.json(await getArticle(c.env.DB, session.newsroom.id, id), 201);
});

articleRoutes.put('/:id', async (c) => {
  const { session, deps } = c.var;
  const id = c.req.param('id');
  await assertCanEdit(c, id);
  const input = await body(c, articleInput);
  await updateArticle(c.env.DB, session.newsroom.id, id, input, deps.now());
  const article = await getArticle(c.env.DB, session.newsroom.id, id);
  if (article.status === 'published') {
    await purgeFor(c, { newsroomSlug: session.newsroom.slug, articleSlug: article.slug, categorySlug: article.categorySlug });
  }
  return c.json(article);
});

articleRoutes.delete('/:id', requireRole('editor'), async (c) => {
  const { session } = c.var;
  const before = await getArticle(c.env.DB, session.newsroom.id, c.req.param('id'));
  await deleteArticle(c.env.DB, session.newsroom.id, before.id);
  await purgeFor(c, { newsroomSlug: session.newsroom.slug, articleSlug: before.slug, categorySlug: before.categorySlug });
  return c.json({ ok: true });
});

articleRoutes.post('/:id/publish', requireRole('editor'), async (c) => {
  const { session, deps } = c.var;
  const { slot } = await body(c, publishInput);
  const touched = await publishArticle(c.env.DB, session.newsroom.id, c.req.param('id'), slot, deps.now());
  await purgeFor(c, touched);
  return c.json(await getArticle(c.env.DB, session.newsroom.id, c.req.param('id')));
});

articleRoutes.post('/:id/unpublish', requireRole('editor'), async (c) => {
  const { session, deps } = c.var;
  const touched = await unpublishArticle(c.env.DB, session.newsroom.id, c.req.param('id'), deps.now());
  await purgeFor(c, touched);
  return c.json(await getArticle(c.env.DB, session.newsroom.id, c.req.param('id')));
});

articleRoutes.post('/:id/schedule', requireRole('editor'), async (c) => {
  const { session, deps } = c.var;
  const { at } = await body(c, scheduleInput);
  await scheduleArticle(c.env.DB, session.newsroom.id, c.req.param('id'), at, deps.now());
  return c.json(await getArticle(c.env.DB, session.newsroom.id, c.req.param('id')));
});

/** Rascunho ou revisão; também serve para cancelar um agendamento. */
articleRoutes.post('/:id/status', async (c) => {
  const { session, deps } = c.var;
  const id = c.req.param('id');
  await assertCanEdit(c, id);
  const { status } = await body(c, statusInput);
  await setDraftStatus(c.env.DB, session.newsroom.id, id, status, deps.now());
  return c.json(await getArticle(c.env.DB, session.newsroom.id, id));
});

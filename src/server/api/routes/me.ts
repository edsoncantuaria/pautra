import { Hono } from 'hono';
import { z } from 'zod';
import { newsroomInput } from '../../../lib/validation';
import { createNewsroom, newsroomsOf } from '../../auth/service';
import { switchNewsroom } from '../../auth/session';
import { panelContext, updateNewsroom } from '../../content/newsroom';
import { notFound } from '../../errors';
import type { AppEnv } from '../context';
import { body, requireRole } from '../middleware';

export const meRoutes = new Hono<AppEnv>();

meRoutes.get('/me', requireRole(), async (c) => {
  const { session, deps } = c.var;
  const newsrooms = await newsroomsOf(c.env.DB, session.userId);
  return c.json(await panelContext(c.env.DB, session, newsrooms, deps.now()));
});

meRoutes.post('/me/newsroom', requireRole(), async (c) => {
  const { newsroomId } = await body(c, z.object({ newsroomId: z.string().length(32) }));
  const ok = await switchNewsroom(c.env.DB, c.var.token, c.var.session.userId, newsroomId);
  if (!ok) throw notFound('Jornal');
  return c.json({ ok: true });
});

/** Cria outro jornal na mesma conta; quem cria é o dono dele. */
meRoutes.post('/newsrooms', requireRole(), async (c) => {
  const { name } = await body(c, newsroomInput.pick({ name: true }));
  const id = await createNewsroom(c.env.DB, c.var.session.userId, name, c.var.deps.now());
  await switchNewsroom(c.env.DB, c.var.token, c.var.session.userId, id);
  return c.json({ ok: true }, 201);
});

meRoutes.put('/newsroom', requireRole('editor'), async (c) => {
  const input = await body(c, newsroomInput);
  await updateNewsroom(c.env.DB, c.var.session.newsroom.id, input);
  return c.json({ ok: true });
});

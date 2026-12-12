import { Hono } from 'hono';
import { z } from 'zod';
import { newsroomInput } from '../../../lib/validation';
import { createNewsroom, newsroomsOf } from '../../auth/service';
import { switchNewsroom } from '../../auth/session';
import { panelContext, updateNewsroom } from '../../content/newsroom';
import { allow } from '../../auth/ratelimit';
import { DomainError, notFound } from '../../errors';
import { MAX_PHOTO_BYTES, storePhoto } from '../../media';
import { photoUrl } from '../../../lib/photo';
import { type AppEnv, clientIp } from '../context';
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

/** Foto do autor da própria conta: mesmos bytes e limite da foto de capa. */
meRoutes.post('/me/photo', requireRole(), async (c) => {
  const { session, deps } = c.var;
  if (!(await allow(c.env.DB, 'upload', `${session.userId}:${clientIp(c)}`, deps.now()))) {
    throw new DomainError('rate_limited', 'Muitos envios seguidos. Espere alguns minutos.', 429);
  }
  const declared = Number(c.req.header('content-length') ?? 0);
  if (declared > MAX_PHOTO_BYTES + 4096) throw new DomainError('too_large', 'A foto passa de 8 MB.', 413, 'photo');
  const form = await c.req.formData().catch(() => null);
  const file = form?.get('photo');
  if (!(file instanceof File)) throw new DomainError('missing_file', 'Escolha uma imagem para enviar.', 400, 'photo');
  const key = await storePhoto(c.env.MEDIA, session.newsroom.id, new Uint8Array(await file.arrayBuffer()));
  await c.env.DB.prepare('UPDATE users SET photo_key = ? WHERE id = ?').bind(key, session.userId).run();
  return c.json({ key, url: photoUrl(key) }, 201);
});

meRoutes.delete('/me/photo', requireRole(), async (c) => {
  await c.env.DB.prepare('UPDATE users SET photo_key = NULL WHERE id = ?').bind(c.var.session.userId).run();
  return c.json({ ok: true, url: null });
});

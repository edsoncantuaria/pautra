import { Hono } from 'hono';
import { allow } from '../../auth/ratelimit';
import { DomainError } from '../../errors';
import { MAX_PHOTO_BYTES, storePhoto } from '../../media';
import { type AppEnv, clientIp } from '../context';
import { requireRole } from '../middleware';
import { photoUrl } from '../../../lib/photo';

export const mediaRoutes = new Hono<AppEnv>();

/** Envio de foto de capa (JPG, PNG ou WebP até 8 MB). O formato é conferido pelos bytes. */
mediaRoutes.post('/', requireRole(), async (c) => {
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
  return c.json({ key, url: photoUrl(key) }, 201);
});

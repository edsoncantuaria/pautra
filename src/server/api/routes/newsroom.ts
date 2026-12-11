import { Hono } from 'hono';
import { categoryInput, inviteInput, mirrorInput, pushInput, roleInput, slotKey } from '../../../lib/validation';
import { createInvite, pendingInvites } from '../../auth/invites';
import { findUserByEmail } from '../../auth/service';
import { purge } from '../../cache';
import { createCategory, deleteCategory, listCategories, renameCategory } from '../../content/categories';
import { getMirror, clearSlot, placeInSlot } from '../../content/slots';
import { changeRole, listMembers, removeMember } from '../../content/team';
import { DomainError } from '../../errors';
import { requireMailer } from '../../mail/mailer';
import { inviteMail } from '../../mail/templates';
import { pushOverview, sendPush } from '../../push/service';
import type { AppEnv, Ctx } from '../context';
import { body, requireRole } from '../middleware';

/** Editorias, equipe, espelho da home e push: tudo o que pertence ao jornal da sessão. */
export const newsroomRoutes = new Hono<AppEnv>();
newsroomRoutes.use('*', requireRole());

const origin = (c: Ctx): string => new URL(c.req.url).origin;

// ---- editorias
newsroomRoutes.get('/categories', async (c) => c.json({ items: await listCategories(c.env.DB, c.var.session.newsroom.id) }));

newsroomRoutes.post('/categories', requireRole('editor'), async (c) => {
  const { name } = await body(c, categoryInput);
  return c.json(await createCategory(c.env.DB, c.var.session.newsroom.id, name), 201);
});

newsroomRoutes.put('/categories/:id', requireRole('editor'), async (c) => {
  const { name } = await body(c, categoryInput);
  await renameCategory(c.env.DB, c.var.session.newsroom.id, c.req.param('id'), name);
  return c.json({ ok: true });
});

newsroomRoutes.delete('/categories/:id', requireRole('editor'), async (c) => {
  await deleteCategory(c.env.DB, c.var.session.newsroom.id, c.req.param('id'));
  return c.json({ ok: true });
});

// ---- espelho da home
newsroomRoutes.get('/mirror', async (c) => c.json({ slots: await getMirror(c.env.DB, c.var.session.newsroom.id) }));

newsroomRoutes.put('/mirror/:slot', requireRole('editor'), async (c) => {
  const { session } = c.var;
  const slot = slotKey.parse(c.req.param('slot'));
  const { articleId } = await body(c, mirrorInput);
  if (articleId) await placeInSlot(c.env.DB, session.newsroom.id, slot, articleId);
  else await clearSlot(c.env.DB, session.newsroom.id, slot);
  await purge(c.var.deps.cache(), origin(c), [{ newsroomSlug: session.newsroom.slug, articleSlug: '', categorySlug: null }]);
  return c.json({ slots: await getMirror(c.env.DB, session.newsroom.id) });
});

// ---- equipe
newsroomRoutes.get('/team', requireRole('editor'), async (c) => {
  const { session, deps } = c.var;
  return c.json({
    members: await listMembers(c.env.DB, session.newsroom.id),
    invites: await pendingInvites(c.env.DB, session.newsroom.id, deps.now()),
  });
});

newsroomRoutes.post('/team/invites', requireRole('owner'), async (c) => {
  const { session, deps } = c.var;
  const input = await body(c, inviteInput);
  const mailer = requireMailer(deps.mailer(c.env));
  const existing = await findUserByEmail(c.env.DB, input.email);
  const members = await listMembers(c.env.DB, session.newsroom.id);
  if (members.some((m) => m.email === input.email)) throw new DomainError('already_member', 'Essa pessoa já está na equipe.', 409, 'email');
  const token = await createInvite(c.env.DB, session.newsroom.id, input.email, input.role, deps.now());
  const page = existing ? 'entrar' : 'registrar';
  await mailer.send(inviteMail(input.email, session.newsroom.name, session.name, `${c.env.APP_URL}/${page}?convite=${token}`));
  return c.json({ ok: true }, 201);
});

newsroomRoutes.put('/team/:userId', requireRole('owner'), async (c) => {
  const { role } = await body(c, roleInput);
  await changeRole(c.env.DB, c.var.session.newsroom.id, c.req.param('userId'), role);
  return c.json({ ok: true });
});

newsroomRoutes.delete('/team/:userId', requireRole('owner'), async (c) => {
  await removeMember(c.env.DB, c.var.session.newsroom.id, c.req.param('userId'), c.var.session.userId);
  return c.json({ ok: true });
});

// ---- push
newsroomRoutes.get('/push', requireRole('editor'), async (c) =>
  c.json(await pushOverview(c.env.DB, c.var.session.newsroom.id, c.var.deps.now())),
);

newsroomRoutes.post('/push', requireRole('editor'), async (c) => {
  const { session, deps } = c.var;
  const input = await body(c, pushInput);
  const gateway = deps.pushGateway(c.env);
  if (!gateway) throw new DomainError('push_unavailable', 'O provedor de push não está configurado neste servidor.', 503);
  return c.json(await sendPush(c.env.DB, gateway, session.newsroom, session.userId, input, deps.now()), 201);
});

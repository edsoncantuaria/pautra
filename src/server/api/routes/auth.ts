import { Hono } from 'hono';
import { forgotInput, loginInput, registerInput, resetInput } from '../../../lib/validation';
import { requestPasswordReset } from '../../auth/recovery';
import { readInvite } from '../../auth/invites';
import { allow } from '../../auth/ratelimit';
import { login, register, resetPassword } from '../../auth/service';
import { clearedCookie, endSession, sessionCookie, tokenFromCookie } from '../../auth/session';
import { first } from '../../db';
import { DomainError } from '../../errors';
import { requireMailer } from '../../mail/mailer';
import { type AppEnv, type Ctx, clientIp, secureCookies } from '../context';
import { body } from '../middleware';

export const authRoutes = new Hono<AppEnv>();

async function limit(c: Ctx, route: 'login' | 'register' | 'forgot' | 'reset'): Promise<void> {
  if (!(await allow(c.env.DB, route, clientIp(c), c.var.deps.now()))) {
    throw new DomainError('rate_limited', 'Muitas tentativas. Espere alguns minutos e tente de novo.', 429);
  }
}

authRoutes.post('/register', async (c) => {
  await limit(c, 'register');
  const input = await body(c, registerInput);
  const token = await register(c.env.DB, input, c.var.deps.now());
  c.header('set-cookie', sessionCookie(token, secureCookies(c)));
  return c.json({ ok: true }, 201);
});

authRoutes.post('/login', async (c) => {
  await limit(c, 'login');
  const input = await body(c, loginInput);
  const token = await login(c.env.DB, input, c.var.deps.now());
  c.header('set-cookie', sessionCookie(token, secureCookies(c)));
  return c.json({ ok: true });
});

authRoutes.post('/logout', async (c) => {
  const token = tokenFromCookie(c.req.header('cookie'));
  if (token) await endSession(c.env.DB, token);
  c.header('set-cookie', clearedCookie(secureCookies(c)));
  return c.json({ ok: true });
});

/** Sem SMTP configurado a resposta é 503 visível; nunca devolvemos o token ao navegador nem só o escrevemos no log. */
authRoutes.post('/forgot', async (c) => {
  await limit(c, 'forgot');
  const { email } = await body(c, forgotInput);
  const mailer = requireMailer(c.var.deps.mailer(c.env));
  await requestPasswordReset(c.env.DB, mailer, c.env.APP_URL, email, c.var.deps.now());
  return c.json({ ok: true }, 202);
});

authRoutes.post('/reset', async (c) => {
  await limit(c, 'reset');
  const input = await body(c, resetInput);
  await resetPassword(c.env.DB, input.token, input.password, c.var.deps.now());
  return c.json({ ok: true });
});

/** Dados do convite para pré-preencher o cadastro (e-mail e nome do jornal). */
authRoutes.get('/invite/:token', async (c) => {
  const invite = await readInvite(c.env.DB, c.req.param('token'), c.var.deps.now());
  if (!invite) throw new DomainError('invite_invalid', 'Este convite não vale mais.', 404);
  const newsroom = await first<{ name: string }>(c.env.DB.prepare('SELECT name FROM newsrooms WHERE id = ?').bind(invite.newsroom_id));
  const exists = await first(c.env.DB.prepare('SELECT 1 AS ok FROM users WHERE email = ?').bind(invite.email));
  return c.json({ email: invite.email, newsroom: newsroom?.name ?? '', hasAccount: Boolean(exists) });
});

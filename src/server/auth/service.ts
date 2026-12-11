import type { z } from 'zod';
import type { loginInput, registerInput } from '../../lib/validation';
import { slugify } from '../../lib/slug';
import { type Db, first, isUniqueViolation, newId, rows } from '../db';
import { DomainError } from '../errors';
import { hashPassword, sha256Hex, verifyPassword } from './crypto';
import { acceptInvite, readInvite } from './invites';
import { createSession } from './session';

const DEFAULT_CATEGORIES = ['Cidade', 'Política', 'Economia', 'Esporte', 'Cultura', 'Saúde'];
const BAD_LOGIN = new DomainError('bad_credentials', 'E-mail ou senha incorretos. Confira os dados ou recupere a senha.', 401);
// Hash fixo para gastar o mesmo tempo quando o e-mail não existe.
const DUMMY_HASH = 'pbkdf2$100000$AAAAAAAAAAAAAAAAAAAAAA==$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=';

async function freeSlug(db: Db, name: string): Promise<string> {
  const base = slugify(name, 40);
  for (let n = 1; n < 50; n += 1) {
    const candidate = n === 1 ? base : `${base}-${n}`;
    if (!(await first(db.prepare('SELECT 1 AS ok FROM newsrooms WHERE slug = ?').bind(candidate)))) return candidate;
  }
  return `${base}-${newId().slice(0, 6)}`;
}

/** Cria o jornal com o usuário como dono e as editorias padrão. */
export async function createNewsroom(db: Db, userId: string, name: string, now: number): Promise<string> {
  const id = newId();
  const slug = await freeSlug(db, name);
  const categories = DEFAULT_CATEGORIES.map((label, position) =>
    db
      .prepare('INSERT INTO categories (id, newsroom_id, slug, name, position) VALUES (?, ?, ?, ?, ?)')
      .bind(newId(), id, slugify(label), label, position),
  );
  await db.batch([
    db.prepare('INSERT INTO newsrooms (id, slug, name, created_at) VALUES (?, ?, ?, ?)').bind(id, slug, name, now),
    db
      .prepare("INSERT INTO memberships (newsroom_id, user_id, role, created_at) VALUES (?, ?, 'owner', ?)")
      .bind(id, userId, now),
    ...categories,
  ]);
  return id;
}

export async function register(db: Db, input: z.infer<typeof registerInput>, now: number): Promise<string> {
  const invite = input.invite ? await readInvite(db, input.invite, now) : null;
  if (input.invite && (!invite || invite.email !== input.email)) {
    throw new DomainError('invite_invalid', 'Este convite não vale mais ou foi enviado para outro e-mail.', 400, 'invite');
  }
  if (!invite && !input.newsroom) throw new DomainError('invalid', 'Dê um nome ao portal.', 400, 'newsroom');

  const userId = newId();
  try {
    await db
      .prepare('INSERT INTO users (id, email, name, password_hash, created_at) VALUES (?, ?, ?, ?, ?)')
      .bind(userId, input.email, input.name, await hashPassword(input.password), now)
      .run();
  } catch (error) {
    if (isUniqueViolation(error)) throw new DomainError('email_taken', 'Já existe uma conta com este e-mail. Entre ou recupere a senha.', 409, 'email');
    throw error;
  }
  const newsroomId = invite
    ? await acceptInvite(db, input.invite as string, userId, input.email, now)
    : await createNewsroom(db, userId, input.newsroom as string, now);
  return createSession(db, userId, newsroomId, now);
}

export async function login(db: Db, input: z.infer<typeof loginInput>, now: number): Promise<string> {
  const user = await first<{ id: string; password_hash: string; email: string }>(
    db.prepare('SELECT id, password_hash, email FROM users WHERE email = ?').bind(input.email),
  );
  const valid = await verifyPassword(input.password, user?.password_hash ?? DUMMY_HASH);
  if (!user || !valid) throw BAD_LOGIN;

  if (input.invite) await acceptInvite(db, input.invite, user.id, user.email, now);
  const membership = await first<{ newsroom_id: string }>(
    db.prepare('SELECT newsroom_id FROM memberships WHERE user_id = ? ORDER BY created_at DESC LIMIT 1').bind(user.id),
  );
  if (!membership) throw new DomainError('no_newsroom', 'Esta conta não pertence a nenhum jornal.', 403);
  return createSession(db, user.id, membership.newsroom_id, now);
}

export async function newsroomsOf(db: Db, userId: string): Promise<{ id: string; slug: string; name: string }[]> {
  return rows(
    db
      .prepare(
        `SELECT n.id, n.slug, n.name FROM memberships m JOIN newsrooms n ON n.id = m.newsroom_id
         WHERE m.user_id = ? ORDER BY n.name`,
      )
      .bind(userId),
  );
}

export async function findUserByEmail(db: Db, email: string): Promise<{ id: string; name: string } | null> {
  return first(db.prepare('SELECT id, name FROM users WHERE email = ?').bind(email));
}

export async function resetPassword(db: Db, token: string, password: string, now: number): Promise<void> {
  const hash = await sha256Hex(token);
  const reset = await first<{ user_id: string }>(
    db.prepare('SELECT user_id FROM password_resets WHERE token_hash = ? AND used_at IS NULL AND expires_at > ?').bind(hash, now),
  );
  if (!reset) throw new DomainError('reset_invalid', 'Este link não vale mais. Peça um novo.', 400, 'token');
  await db.batch([
    db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').bind(await hashPassword(password), reset.user_id),
    db.prepare('UPDATE password_resets SET used_at = ? WHERE token_hash = ?').bind(now, hash),
    db.prepare('DELETE FROM sessions WHERE user_id = ?').bind(reset.user_id),
  ]);
}

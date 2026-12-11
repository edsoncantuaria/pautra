import type { Role, SessionUser } from '../../env';
import { type Db, first } from '../db';
import { randomToken, sha256Hex } from './crypto';

export const SESSION_COOKIE = 'tg_session';
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;

interface SessionRow {
  user_id: string;
  email: string;
  name: string;
  role: Role;
  newsroom_id: string;
  slug: string;
  newsroom_name: string;
  tagline: string;
  locale: 'pt-BR' | 'en' | 'es';
  cache_ttl: number;
}

export async function createSession(db: Db, userId: string, newsroomId: string, now: number): Promise<string> {
  const token = randomToken();
  await db
    .prepare('INSERT INTO sessions (token_hash, user_id, newsroom_id, expires_at, created_at) VALUES (?, ?, ?, ?, ?)')
    .bind(await sha256Hex(token), userId, newsroomId, now + SESSION_TTL_MS, now)
    .run();
  return token;
}

/** A sessão só vale enquanto o usuário continuar membro do jornal em que ela está. */
export async function readSession(db: Db, token: string, now: number): Promise<SessionUser | null> {
  const row = await first<SessionRow>(
    db
      .prepare(
        `SELECT s.user_id, u.email, u.name, m.role, n.id AS newsroom_id, n.slug, n.name AS newsroom_name, n.tagline, n.locale, n.cache_ttl
         FROM sessions s
         JOIN users u ON u.id = s.user_id
         JOIN newsrooms n ON n.id = s.newsroom_id
         JOIN memberships m ON m.newsroom_id = s.newsroom_id AND m.user_id = s.user_id
         WHERE s.token_hash = ? AND s.expires_at > ?`,
      )
      .bind(await sha256Hex(token), now),
  );
  if (!row) return null;
  return {
    userId: row.user_id,
    email: row.email,
    name: row.name,
    role: row.role,
    newsroom: {
      id: row.newsroom_id,
      slug: row.slug,
      name: row.newsroom_name,
      tagline: row.tagline,
      locale: row.locale,
      cacheTtl: row.cache_ttl,
    },
  };
}

export async function switchNewsroom(db: Db, token: string, userId: string, newsroomId: string): Promise<boolean> {
  const member = await first(
    db.prepare('SELECT 1 AS ok FROM memberships WHERE newsroom_id = ? AND user_id = ?').bind(newsroomId, userId),
  );
  if (!member) return false;
  await db.prepare('UPDATE sessions SET newsroom_id = ? WHERE token_hash = ?').bind(newsroomId, await sha256Hex(token)).run();
  return true;
}

export async function endSession(db: Db, token: string): Promise<void> {
  await db.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(await sha256Hex(token)).run();
}

export function sessionCookie(token: string, secure: boolean): string {
  const flags = ['Path=/', 'HttpOnly', 'SameSite=Lax', `Max-Age=${SESSION_TTL_MS / 1000}`];
  if (secure) flags.push('Secure');
  return `${SESSION_COOKIE}=${token}; ${flags.join('; ')}`;
}

export const clearedCookie = (secure: boolean): string =>
  `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure ? '; Secure' : ''}`;

export function tokenFromCookie(header: string | null | undefined): string | null {
  if (!header) return null;
  const prefix = `${SESSION_COOKIE}=`;
  const part = header
    .split(';')
    .map((p) => p.trim())
    .find((p) => p.startsWith(prefix));
  return part ? part.slice(prefix.length) || null : null;
}

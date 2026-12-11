import type { Role } from '../../env';
import { type Db, first, rows } from '../db';
import { DomainError } from '../errors';
import { randomToken, sha256Hex } from './crypto';

const INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000;

interface InviteRow {
  newsroom_id: string;
  email: string;
  role: 'editor' | 'reporter';
}

export async function readInvite(db: Db, token: string, now: number): Promise<InviteRow | null> {
  return first<InviteRow>(
    db
      .prepare('SELECT newsroom_id, email, role FROM invites WHERE token_hash = ? AND accepted_at IS NULL AND expires_at > ?')
      .bind(await sha256Hex(token), now),
  );
}

/** Cria o convite e devolve o token (só vai por e-mail). Um convite novo substitui o pendente do mesmo e-mail. */
export async function createInvite(
  db: Db,
  newsroomId: string,
  email: string,
  role: 'editor' | 'reporter',
  now: number,
): Promise<string> {
  const token = randomToken();
  await db.batch([
    db.prepare('DELETE FROM invites WHERE newsroom_id = ? AND email = ? AND accepted_at IS NULL').bind(newsroomId, email),
    db
      .prepare('INSERT INTO invites (token_hash, newsroom_id, email, role, expires_at, created_at) VALUES (?, ?, ?, ?, ?, ?)')
      .bind(await sha256Hex(token), newsroomId, email, role, now + INVITE_TTL_MS, now),
  ]);
  return token;
}

/** Entra no jornal do convite. O e-mail da conta precisa ser o do convite. */
export async function acceptInvite(db: Db, token: string, userId: string, userEmail: string, now: number): Promise<string> {
  const invite = await readInvite(db, token, now);
  if (!invite || invite.email !== userEmail) {
    throw new DomainError('invite_invalid', 'Este convite não vale mais ou foi enviado para outro e-mail.', 400, 'invite');
  }
  await db.batch([
    db
      .prepare('INSERT OR IGNORE INTO memberships (newsroom_id, user_id, role, created_at) VALUES (?, ?, ?, ?)')
      .bind(invite.newsroom_id, userId, invite.role, now),
    db.prepare('UPDATE invites SET accepted_at = ? WHERE token_hash = ?').bind(now, await sha256Hex(token)),
  ]);
  return invite.newsroom_id;
}

export async function pendingInvites(db: Db, newsroomId: string, now: number): Promise<{ email: string; role: Role; expiresAt: number }[]> {
  const found = await rows<{ email: string; role: Role; expires_at: number }>(
    db
      .prepare('SELECT email, role, expires_at FROM invites WHERE newsroom_id = ? AND accepted_at IS NULL AND expires_at > ? ORDER BY created_at DESC')
      .bind(newsroomId, now),
  );
  return found.map((r) => ({ email: r.email, role: r.role, expiresAt: r.expires_at }));
}

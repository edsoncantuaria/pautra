import type { Role } from '../../env';
import { type Db, first, rows } from '../db';
import { photoUrl } from '../../lib/photo';
import { DomainError, forbidden, notFound } from '../errors';

export interface Member {
  userId: string;
  name: string;
  email: string;
  role: Role;
  photoUrl: string | null;
}

export async function listMembers(db: Db, newsroomId: string): Promise<Member[]> {
  const found = await rows<{ user_id: string; name: string; email: string; role: Role; photo_key: string | null }>(
    db
      .prepare(
        `SELECT u.id AS user_id, u.name, u.email, u.photo_key, m.role FROM memberships m JOIN users u ON u.id = m.user_id
         WHERE m.newsroom_id = ? ORDER BY CASE m.role WHEN 'owner' THEN 0 WHEN 'editor' THEN 1 ELSE 2 END, u.name`,
      )
      .bind(newsroomId),
  );
  return found.map((r) => ({ userId: r.user_id, name: r.name, email: r.email, role: r.role, photoUrl: photoUrl(r.photo_key) }));
}

async function roleOf(db: Db, newsroomId: string, userId: string): Promise<Role> {
  const row = await first<{ role: Role }>(
    db.prepare('SELECT role FROM memberships WHERE newsroom_id = ? AND user_id = ?').bind(newsroomId, userId),
  );
  if (!row) throw notFound('Pessoa');
  return row.role;
}

/** O dono não muda de papel nem sai: o jornal sempre tem alguém responsável. */
export async function changeRole(db: Db, newsroomId: string, userId: string, role: 'editor' | 'reporter'): Promise<void> {
  if ((await roleOf(db, newsroomId, userId)) === 'owner') throw forbidden('O papel do dono não pode ser mudado.');
  await db.prepare('UPDATE memberships SET role = ? WHERE newsroom_id = ? AND user_id = ?').bind(role, newsroomId, userId).run();
}

export async function removeMember(db: Db, newsroomId: string, userId: string, actorId: string): Promise<void> {
  if (userId === actorId) throw new DomainError('self', 'Você não pode remover a si mesmo.', 409);
  if ((await roleOf(db, newsroomId, userId)) === 'owner') throw forbidden('O dono não pode ser removido.');
  await db.batch([
    db.prepare('DELETE FROM sessions WHERE user_id = ? AND newsroom_id = ?').bind(userId, newsroomId),
    db.prepare('DELETE FROM memberships WHERE newsroom_id = ? AND user_id = ?').bind(newsroomId, userId),
  ]);
}

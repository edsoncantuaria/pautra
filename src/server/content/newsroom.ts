import type { z } from 'zod';
import type { newsroomInput } from '../../lib/validation';
import { startOfNewsDay } from '../../lib/time';
import type { SessionUser } from '../../env';
import { photoUrl } from '../../lib/photo';
import { type Db, first } from '../db';
import { countSince } from './public';

export async function updateNewsroom(db: Db, newsroomId: string, input: z.infer<typeof newsroomInput>): Promise<void> {
  await db
    .prepare('UPDATE newsrooms SET name = ?, tagline = ?, locale = ?, cache_ttl = ? WHERE id = ?')
    .bind(input.name, input.tagline, input.locale, input.cacheTtl, newsroomId)
    .run();
}

/** Perfil do painel: quem está logado, em qual jornal e quantas matérias foram ao ar hoje. */
export async function panelContext(db: Db, session: SessionUser, newsrooms: { id: string; slug: string; name: string }[], now: number) {
  const own = await first<{ photo_key: string | null }>(db.prepare('SELECT photo_key FROM users WHERE id = ?').bind(session.userId));
  return {
    user: { id: session.userId, name: session.name, email: session.email, role: session.role, photoUrl: photoUrl(own?.photo_key ?? null) },
    newsroom: session.newsroom,
    newsrooms,
    publishedToday: await countSince(db, session.newsroom.id, startOfNewsDay(now)),
  };
}

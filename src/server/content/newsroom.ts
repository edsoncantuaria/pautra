import type { z } from 'zod';
import type { newsroomInput } from '../../lib/validation';
import { startOfNewsDay } from '../../lib/time';
import type { SessionUser } from '../../env';
import { type Db } from '../db';
import { countSince } from './public';

export async function updateNewsroom(db: Db, newsroomId: string, input: z.infer<typeof newsroomInput>): Promise<void> {
  await db
    .prepare('UPDATE newsrooms SET name = ?, tagline = ?, locale = ?, cache_ttl = ? WHERE id = ?')
    .bind(input.name, input.tagline, input.locale, input.cacheTtl, newsroomId)
    .run();
}

/** Perfil do painel: quem está logado, em qual jornal e quantas matérias foram ao ar hoje. */
export async function panelContext(db: Db, session: SessionUser, newsrooms: { id: string; slug: string; name: string }[], now: number) {
  return {
    user: { id: session.userId, name: session.name, email: session.email, role: session.role },
    newsroom: session.newsroom,
    newsrooms,
    tiragem: await countSince(db, session.newsroom.id, startOfNewsDay(now)),
  };
}

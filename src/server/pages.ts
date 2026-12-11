import type { AstroGlobal } from 'astro';
import type { SessionUser } from '../env';
import type { Db } from './db';
import { readSession, tokenFromCookie } from './auth/session';
import { type PublicCategory, type PublicNewsroom, findNewsroom, publicCategories } from './content/public';

export interface Portal {
  db: Db;
  newsroom: PublicNewsroom;
  categories: PublicCategory[];
  base: string;
}

/** Carrega o jornal da URL e marca a resposta com o tempo de cache dele (o middleware guarda na borda). */
export async function loadPortal(astro: AstroGlobal): Promise<Portal | null> {
  const db = astro.locals.runtime.env.DB;
  const newsroom = await findNewsroom(db, astro.params.newsroom ?? '');
  if (!newsroom) return null;
  astro.response.headers.set('x-edge-ttl', String(newsroom.cacheTtl));
  return { db, newsroom, categories: await publicCategories(db, newsroom.id), base: `/j/${newsroom.slug}` };
}

/** Sessão do painel a partir do cookie; sem sessão válida devolve `null`. */
export async function sessionOf(request: Request, db: Db): Promise<SessionUser | null> {
  const token = tokenFromCookie(request.headers.get('cookie'));
  return token ? readSession(db, token, Date.now()) : null;
}

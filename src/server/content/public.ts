import type { PortalLocale } from '../../lib/time';
import { type Db, first, rows } from '../db';
import { ARTICLE_COLUMNS, AUTHOR_JOIN, type Article, type ArticleRow, toArticle } from './types';

/**
 * Leituras do portal e do app. Cada consulta usa um índice de `articles` (ver migrations/0001_init.sql),
 * escolhe colunas explícitas, nunca traz o texto em listas e pagina por cursor em vez de OFFSET.
 */

export interface PublicNewsroom {
  id: string;
  slug: string;
  name: string;
  tagline: string;
  locale: PortalLocale;
  cacheTtl: number;
}

export interface PublicCategory {
  id: string;
  slug: string;
  name: string;
}

export const PAGE_SIZE = 6;
const CURSOR = /^(\d{10,16})\.([0-9a-f]{32})$/;

export async function findNewsroom(db: Db, slug: string): Promise<PublicNewsroom | null> {
  const row = await first<{ id: string; slug: string; name: string; tagline: string; locale: PortalLocale; cache_ttl: number }>(
    db.prepare('SELECT id, slug, name, tagline, locale, cache_ttl FROM newsrooms WHERE slug = ?').bind(slug),
  );
  return row && { id: row.id, slug: row.slug, name: row.name, tagline: row.tagline, locale: row.locale, cacheTtl: row.cache_ttl };
}

export async function publicCategories(db: Db, newsroomId: string): Promise<PublicCategory[]> {
  return rows<PublicCategory>(
    db.prepare('SELECT id, slug, name FROM categories WHERE newsroom_id = ? ORDER BY position, name').bind(newsroomId),
  );
}

export interface Page {
  items: Article[];
  next: string | null;
}

export const cursorOf = (a: Pick<Article, 'publishedAt' | 'id'>): string => `${a.publishedAt}.${a.id}`;

/** Lista as matérias no ar, da mais nova para a mais antiga. `after` é o cursor da última exibida. */
export async function listPublished(
  db: Db,
  newsroomId: string,
  opts: { categoryId?: string; after?: string | null; limit?: number } = {},
): Promise<Page> {
  const limit = opts.limit ?? PAGE_SIZE;
  const cursor = opts.after ? CURSOR.exec(opts.after) : null;
  const filters = ["a.newsroom_id = ?1", "a.status = 'published'"];
  const params: (string | number)[] = [newsroomId];
  if (opts.categoryId) {
    params.push(opts.categoryId);
    filters.push(`a.category_id = ?${params.length}`);
  }
  if (cursor) {
    params.push(Number(cursor[1]), cursor[2] as string);
    const ts = `?${params.length - 1}`;
    filters.push(`(a.published_at < ${ts} OR (a.published_at = ${ts} AND a.id < ?${params.length}))`);
  }
  const found = await rows<ArticleRow>(
    db
      .prepare(
        `SELECT ${ARTICLE_COLUMNS} FROM articles a LEFT JOIN categories c ON c.id = a.category_id ${AUTHOR_JOIN}
         WHERE ${filters.join(' AND ')} ORDER BY a.published_at DESC, a.id DESC LIMIT ${limit + 1}`,
      )
      .bind(...params),
  );
  const items = found.slice(0, limit).map((r) => toArticle(r));
  const last = items[items.length - 1];
  return { items, next: found.length > limit && last ? cursorOf(last) : null };
}

export async function findPublished(db: Db, newsroomId: string, slug: string): Promise<Article | null> {
  const row = await first<ArticleRow>(
    db
      .prepare(
        `SELECT ${ARTICLE_COLUMNS}, a.body FROM articles a LEFT JOIN categories c ON c.id = a.category_id ${AUTHOR_JOIN}
         WHERE a.newsroom_id = ? AND a.slug = ? AND a.status = 'published'`,
      )
      .bind(newsroomId, slug),
  );
  return row && toArticle(row, true);
}

/** O que está nos espaços da capa, por nome do espaço. */
export async function frontSlots(db: Db, newsroomId: string): Promise<Record<string, Article>> {
  const found = await rows<ArticleRow & { slot: string }>(
    db
      .prepare(
        `SELECT ${ARTICLE_COLUMNS}, s.slot AS slot
         FROM slots s JOIN articles a ON a.id = s.article_id LEFT JOIN categories c ON c.id = a.category_id ${AUTHOR_JOIN}
         WHERE s.newsroom_id = ? AND a.status = 'published'`,
      )
      .bind(newsroomId),
  );
  return Object.fromEntries(found.map((row) => [row.slot, toArticle(row)]));
}

/** Termos do leitor viram prefixos do FTS5; letras e números só, então nada do texto vira sintaxe de busca. */
export function searchExpression(newsroomId: string, text: string): string | null {
  const terms = (text.match(/[\p{L}\p{N}]+/gu) ?? []).slice(0, 6);
  if (!terms.length) return null;
  return `nid:"${newsroomId}" AND ${terms.map((t) => `"${t}"*`).join(' AND ')}`;
}

export async function searchPublished(db: Db, newsroomId: string, text: string, limit = 30): Promise<Article[]> {
  const expression = searchExpression(newsroomId, text);
  if (!expression) return [];
  const found = await rows<ArticleRow>(
    db
      .prepare(
        `SELECT ${ARTICLE_COLUMNS} FROM articles_fts f
         JOIN articles a ON a.rowid = f.rowid LEFT JOIN categories c ON c.id = a.category_id ${AUTHOR_JOIN}
         WHERE articles_fts MATCH ? AND a.status = 'published' ORDER BY a.published_at DESC, a.id DESC LIMIT ${limit}`,
      )
      .bind(expression),
  );
  return found.map((r) => toArticle(r));
}

export async function sitemapEntries(db: Db, newsroomId: string): Promise<{ slug: string; at: number }[]> {
  return rows(
    db
      .prepare(
        `SELECT slug, published_at AS at FROM articles WHERE newsroom_id = ? AND status = 'published'
         ORDER BY published_at DESC, id DESC LIMIT 1000`,
      )
      .bind(newsroomId),
  );
}

/** Matérias publicadas desde o início do dia: o número do odômetro. */
export async function countSince(db: Db, newsroomId: string, since: number): Promise<number> {
  const row = await first<{ n: number }>(
    db
      .prepare("SELECT COUNT(*) AS n FROM articles WHERE newsroom_id = ? AND status = 'published' AND published_at >= ?")
      .bind(newsroomId, since),
  );
  return row?.n ?? 0;
}

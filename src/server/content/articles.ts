import type { ArticleInput } from '../../lib/validation';
import { wordsOf } from '../../lib/reading';
import { slugify } from '../../lib/slug';
import { type Db, first, newId, rows } from '../db';
import { notFound } from '../errors';
import { ARTICLE_COLUMNS, AUTHOR_JOIN, type Article, type ArticleRow, toArticle } from './types';

/** Matérias no ar há mais que isso saem da fila da mesa; continuam acháveis pela busca. */
export const LIVE_WINDOW_MS = 14 * 24 * 60 * 60 * 1000;
const QUEUE_LIMIT = 200;

const FROM_JOINS = `FROM articles a
  LEFT JOIN categories c ON c.id = a.category_id
  ${AUTHOR_JOIN}
  LEFT JOIN slots s ON s.article_id = a.id`;

const likePattern = (q: string): string => `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;

export async function listQueue(db: Db, newsroomId: string, q: string, now: number): Promise<Article[]> {
  const base = `SELECT ${ARTICLE_COLUMNS}, s.slot AS slot ${FROM_JOINS} WHERE a.newsroom_id = ?1`;
  const statement = q
    ? db
        .prepare(
          `${base} AND (a.title LIKE ?2 ESCAPE '\\' OR a.author_name LIKE ?2 ESCAPE '\\' OR c.name LIKE ?2 ESCAPE '\\')
           ORDER BY a.updated_at DESC LIMIT ${QUEUE_LIMIT}`,
        )
        .bind(newsroomId, likePattern(q))
    : db
        .prepare(
          `${base} AND (a.status IN ('draft', 'review', 'scheduled') OR a.published_at >= ?2 OR s.slot IS NOT NULL)
           ORDER BY a.updated_at DESC LIMIT ${QUEUE_LIMIT}`,
        )
        .bind(newsroomId, now - LIVE_WINDOW_MS);
  return (await rows<ArticleRow>(statement)).map((r) => toArticle(r));
}

export async function getArticleRow(db: Db, newsroomId: string, id: string): Promise<ArticleRow | null> {
  return first<ArticleRow>(
    db
      .prepare(`SELECT ${ARTICLE_COLUMNS}, a.body, s.slot AS slot ${FROM_JOINS} WHERE a.newsroom_id = ? AND a.id = ?`)
      .bind(newsroomId, id),
  );
}

export async function getArticle(db: Db, newsroomId: string, id: string): Promise<Article> {
  const row = await getArticleRow(db, newsroomId, id);
  if (!row) throw notFound('Matéria');
  return toArticle(row, true);
}

async function freeSlug(db: Db, newsroomId: string, title: string, ownId: string | null): Promise<string> {
  const base = slugify(title);
  for (let n = 1; n < 60; n += 1) {
    const candidate = n === 1 ? base : `${base}-${n}`;
    const taken = await first<{ id: string }>(
      db.prepare('SELECT id FROM articles WHERE newsroom_id = ? AND slug = ?').bind(newsroomId, candidate),
    );
    if (!taken || taken.id === ownId) return candidate;
  }
  return `${base}-${newId().slice(0, 6)}`;
}

/** Valida que editoria e autoria pertencem a este jornal (autorização por dono, sem confiar no id do corpo). */
export async function assertRefsBelong(db: Db, newsroomId: string, input: ArticleInput): Promise<void> {
  if (input.categoryId) {
    const ok = await first(db.prepare('SELECT 1 AS ok FROM categories WHERE id = ? AND newsroom_id = ?').bind(input.categoryId, newsroomId));
    if (!ok) throw notFound('Editoria');
  }
  if (input.authorId) {
    const ok = await first(db.prepare('SELECT 1 AS ok FROM memberships WHERE user_id = ? AND newsroom_id = ?').bind(input.authorId, newsroomId));
    if (!ok) throw notFound('Autor');
  }
}

async function authorName(db: Db, userId: string | null): Promise<string> {
  if (!userId) return '';
  return (await first<{ name: string }>(db.prepare('SELECT name FROM users WHERE id = ?').bind(userId)))?.name ?? '';
}

export async function createArticle(db: Db, newsroomId: string, input: ArticleInput, now: number): Promise<string> {
  await assertRefsBelong(db, newsroomId, input);
  const id = newId();
  await db
    .prepare(
      `INSERT INTO articles (id, newsroom_id, slug, title, dek, body, words, category_id, author_id, author_name,
         photo_key, photo_alt, photo_caption, photo_credit, focal_x, focal_y, created_at, updated_at)
       VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16, ?17, ?17)`,
    )
    .bind(
      id, newsroomId, await freeSlug(db, newsroomId, input.title, null), input.title, input.dek, input.body,
      wordsOf(input.body), input.categoryId, input.authorId, await authorName(db, input.authorId),
      input.photoKey, input.photoAlt, input.photoCaption, input.photoCredit, input.focalX, input.focalY, now,
    )
    .run();
  return id;
}

/** O endereço só acompanha o título enquanto a matéria nunca foi ao ar; depois disso o link fica estável. */
export async function updateArticle(db: Db, newsroomId: string, id: string, input: ArticleInput, now: number): Promise<void> {
  const current = await getArticleRow(db, newsroomId, id);
  if (!current) throw notFound('Matéria');
  await assertRefsBelong(db, newsroomId, input);
  const everPublished = current.published_at !== null || current.status === 'published';
  const slug = everPublished ? current.slug : await freeSlug(db, newsroomId, input.title, id);
  await db
    .prepare(
      `UPDATE articles SET slug = ?3, title = ?4, dek = ?5, body = ?6, words = ?7, category_id = ?8, author_id = ?9, author_name = ?10,
         photo_key = ?11, photo_alt = ?12, photo_caption = ?13, photo_credit = ?14, focal_x = ?15, focal_y = ?16, updated_at = ?17
       WHERE newsroom_id = ?1 AND id = ?2`,
    )
    .bind(
      newsroomId, id, slug, input.title, input.dek, input.body, wordsOf(input.body), input.categoryId, input.authorId,
      await authorName(db, input.authorId), input.photoKey, input.photoAlt, input.photoCaption, input.photoCredit,
      input.focalX, input.focalY, now,
    )
    .run();
}

export async function deleteArticle(db: Db, newsroomId: string, id: string): Promise<void> {
  const result = await db.prepare('DELETE FROM articles WHERE newsroom_id = ? AND id = ?').bind(newsroomId, id).run();
  if (!result.meta.changes) throw notFound('Matéria');
}

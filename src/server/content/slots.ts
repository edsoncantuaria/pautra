import { SLOT_KEYS, type SlotKey } from '../../lib/validation';
import { type Db, first, rows } from '../db';
import { DomainError, notFound } from '../errors';
import { ARTICLE_COLUMNS, AUTHOR_JOIN, type Article, type ArticleRow, toArticle } from './types';

export interface MirrorSlot {
  slot: SlotKey;
  article: Article | null;
}

export async function getMirror(db: Db, newsroomId: string): Promise<MirrorSlot[]> {
  const found = await rows<ArticleRow & { slot: SlotKey }>(
    db
      .prepare(
        `SELECT ${ARTICLE_COLUMNS}, s.slot AS slot
         FROM slots s JOIN articles a ON a.id = s.article_id LEFT JOIN categories c ON c.id = a.category_id ${AUTHOR_JOIN}
         WHERE s.newsroom_id = ?`,
      )
      .bind(newsroomId),
  );
  const bySlot = new Map(found.map((row) => [row.slot, toArticle(row)]));
  return SLOT_KEYS.map((slot) => ({ slot, article: bySlot.get(slot) ?? null }));
}

/** Coloca uma matéria no ar num espaço. Quem estava lá continua no ar, só sai da capa. */
export async function placeInSlot(db: Db, newsroomId: string, slot: SlotKey, articleId: string): Promise<void> {
  const article = await first<{ status: string }>(
    db.prepare('SELECT status FROM articles WHERE newsroom_id = ? AND id = ?').bind(newsroomId, articleId),
  );
  if (!article) throw notFound('Matéria');
  if (article.status !== 'published') throw new DomainError('not_live', 'Só matérias no ar entram na capa.', 409);
  await db.batch([
    db.prepare('DELETE FROM slots WHERE newsroom_id = ? AND (slot = ? OR article_id = ?)').bind(newsroomId, slot, articleId),
    db.prepare('INSERT INTO slots (newsroom_id, slot, article_id) VALUES (?, ?, ?)').bind(newsroomId, slot, articleId),
  ]);
}

export async function clearSlot(db: Db, newsroomId: string, slot: SlotKey): Promise<void> {
  await db.prepare('DELETE FROM slots WHERE newsroom_id = ? AND slot = ?').bind(newsroomId, slot).run();
}

/** Primeiro espaço livre da capa, ou `null` quando todos estão ocupados. */
export async function firstFreeSlot(db: Db, newsroomId: string): Promise<SlotKey | null> {
  const used = await rows<{ slot: SlotKey }>(db.prepare('SELECT slot FROM slots WHERE newsroom_id = ?').bind(newsroomId));
  const taken = new Set(used.map((r) => r.slot));
  return SLOT_KEYS.find((slot) => !taken.has(slot)) ?? null;
}

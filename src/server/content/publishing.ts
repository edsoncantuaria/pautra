import { type SlotKey, missingToPublish } from '../../lib/validation';
import { type Db, first, rows } from '../db';
import { DomainError, notFound } from '../errors';
import { getArticleRow } from './articles';
import { firstFreeSlot, placeInSlot } from './slots';
import type { ArticleRow, ArticleStatus } from './types';

/** Páginas que mudam com a matéria; o cache de borda é limpo para elas. */
export interface Touched {
  newsroomSlug: string;
  articleSlug: string;
  categorySlug: string | null;
}

async function loadForTransition(db: Db, newsroomId: string, id: string): Promise<ArticleRow> {
  const row = await getArticleRow(db, newsroomId, id);
  if (!row) throw notFound('Matéria');
  return row;
}

function assertComplete(row: ArticleRow): void {
  const missing = missingToPublish({ categoryId: row.category_id, dek: row.dek, title: row.title, body: row.body });
  if (missing.length) {
    throw new DomainError('incomplete', `Não dá para publicar: falta ${missing.join(' e ')}. Complete no editor e tente de novo.`, 409);
  }
}

async function touched(db: Db, newsroomId: string, row: ArticleRow): Promise<Touched> {
  const newsroom = await first<{ slug: string }>(db.prepare('SELECT slug FROM newsrooms WHERE id = ?').bind(newsroomId));
  return { newsroomSlug: newsroom?.slug ?? '', articleSlug: row.slug, categorySlug: row.category_slug };
}

export async function publishArticle(db: Db, newsroomId: string, id: string, slot: SlotKey | 'auto' | null, now: number): Promise<Touched> {
  const row = await loadForTransition(db, newsroomId, id);
  if (row.status !== 'published') {
    assertComplete(row);
    await db
      .prepare("UPDATE articles SET status = 'published', published_at = ?3, scheduled_at = NULL, updated_at = ?3 WHERE newsroom_id = ?1 AND id = ?2")
      .bind(newsroomId, id, now)
      .run();
  }
  const target = slot === 'auto' ? await firstFreeSlot(db, newsroomId) : slot;
  if (target) await placeInSlot(db, newsroomId, target, id);
  return touched(db, newsroomId, row);
}

export async function unpublishArticle(db: Db, newsroomId: string, id: string, now: number): Promise<Touched> {
  const row = await loadForTransition(db, newsroomId, id);
  if (row.status !== 'published') throw new DomainError('not_published', 'Esta matéria não está no ar.', 409);
  await db.batch([
    db.prepare('DELETE FROM slots WHERE newsroom_id = ? AND article_id = ?').bind(newsroomId, id),
    db
      .prepare("UPDATE articles SET status = 'draft', published_at = NULL, updated_at = ?3 WHERE newsroom_id = ?1 AND id = ?2")
      .bind(newsroomId, id, now),
  ]);
  return touched(db, newsroomId, row);
}

export async function scheduleArticle(db: Db, newsroomId: string, id: string, at: number, now: number): Promise<void> {
  const row = await loadForTransition(db, newsroomId, id);
  if (row.status === 'published') throw new DomainError('already_published', 'Esta matéria já está no ar.', 409);
  if (at <= now) throw new DomainError('past', 'Escolha um horário no futuro.', 400, 'at');
  assertComplete(row);
  await db
    .prepare("UPDATE articles SET status = 'scheduled', scheduled_at = ?3, updated_at = ?4 WHERE newsroom_id = ?1 AND id = ?2")
    .bind(newsroomId, id, at, now)
    .run();
}

/** Muda entre rascunho, revisão e agendada→rascunho; publicar e agendar têm rotas próprias. */
export async function setDraftStatus(db: Db, newsroomId: string, id: string, status: Extract<ArticleStatus, 'draft' | 'review'>, now: number): Promise<void> {
  const row = await loadForTransition(db, newsroomId, id);
  if (row.status === 'published') throw new DomainError('published', 'Retire a matéria do ar antes de voltar para rascunho.', 409);
  await db
    .prepare('UPDATE articles SET status = ?3, scheduled_at = NULL, updated_at = ?4 WHERE newsroom_id = ?1 AND id = ?2')
    .bind(newsroomId, id, status, now)
    .run();
}

/** Publica o que já passou do horário. Roda no cron de cada minuto; o índice parcial só enxerga matérias agendadas. */
export async function publishDue(db: Db, now: number): Promise<Touched[]> {
  const due = await rows<{ id: string; newsroom_id: string; slug: string; category_id: string | null }>(
    db
      .prepare("UPDATE articles SET status = 'published', published_at = ?1, scheduled_at = NULL, updated_at = ?1 WHERE status = 'scheduled' AND scheduled_at <= ?1 RETURNING id, newsroom_id, slug, category_id")
      .bind(now),
  );
  const out: Touched[] = [];
  for (const item of due) {
    const info = await first<{ newsroom_slug: string; category_slug: string | null }>(
      db
        .prepare('SELECT n.slug AS newsroom_slug, (SELECT slug FROM categories WHERE id = ?2) AS category_slug FROM newsrooms n WHERE n.id = ?1')
        .bind(item.newsroom_id, item.category_id),
    );
    if (info) out.push({ newsroomSlug: info.newsroom_slug, articleSlug: item.slug, categorySlug: info.category_slug });
  }
  return out;
}

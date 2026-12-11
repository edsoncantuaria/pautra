import { startOfNewsDay } from '../../lib/time';
import { type Db, first, newId, rows } from '../db';
import { DomainError, notFound } from '../errors';
import { type PushGateway, topicOf } from './fcm';

export const PUSH_DAILY_LIMIT = 3;

export interface PushEntry {
  id: string;
  categoryName: string;
  title: string;
  audience: number;
  sentAt: number;
}

export interface PushOverview {
  categories: { id: string; name: string; audience: number; sentToday: number }[];
  history: PushEntry[];
  dailyLimit: number;
}

export async function pushOverview(db: Db, newsroomId: string, now: number): Promise<PushOverview> {
  const since = startOfNewsDay(now);
  const categories = await rows<{ id: string; name: string; audience: number; sent_today: number }>(
    db
      .prepare(
        `SELECT c.id, c.name,
           (SELECT COUNT(*) FROM subscriptions s WHERE s.newsroom_id = c.newsroom_id AND s.category_id = c.id) AS audience,
           (SELECT COUNT(*) FROM push_log p WHERE p.newsroom_id = c.newsroom_id AND p.category_id = c.id AND p.sent_at >= ?2) AS sent_today
         FROM categories c WHERE c.newsroom_id = ?1 ORDER BY c.position, c.name`,
      )
      .bind(newsroomId, since),
  );
  const history = await rows<{ id: string; category_name: string; title: string; audience: number; sent_at: number }>(
    db
      .prepare('SELECT id, category_name, title, audience, sent_at FROM push_log WHERE newsroom_id = ? ORDER BY sent_at DESC LIMIT 50')
      .bind(newsroomId),
  );
  return {
    categories: categories.map((c) => ({ id: c.id, name: c.name, audience: c.audience, sentToday: c.sent_today })),
    history: history.map((h) => ({ id: h.id, categoryName: h.category_name, title: h.title, audience: h.audience, sentAt: h.sent_at })),
    dailyLimit: PUSH_DAILY_LIMIT,
  };
}

interface SendInput {
  categoryId: string;
  articleId: string | null;
  title: string;
}

export async function sendPush(db: Db, gateway: PushGateway, newsroom: { id: string; slug: string; name: string }, userId: string, input: SendInput, now: number): Promise<PushEntry> {
  const category = await first<{ slug: string; name: string }>(
    db.prepare('SELECT slug, name FROM categories WHERE id = ? AND newsroom_id = ?').bind(input.categoryId, newsroom.id),
  );
  if (!category) throw notFound('Editoria');
  if (input.articleId) {
    const ok = await first(
      db.prepare("SELECT 1 AS ok FROM articles WHERE id = ? AND newsroom_id = ? AND status = 'published'").bind(input.articleId, newsroom.id),
    );
    if (!ok) throw notFound('Matéria no ar');
  }
  const today = await first<{ n: number }>(
    db.prepare('SELECT COUNT(*) AS n FROM push_log WHERE newsroom_id = ? AND category_id = ? AND sent_at >= ?').bind(newsroom.id, input.categoryId, startOfNewsDay(now)),
  );
  if ((today?.n ?? 0) >= PUSH_DAILY_LIMIT) {
    throw new DomainError('push_limit', `Esta editoria já recebeu ${PUSH_DAILY_LIMIT} avisos hoje. Tente amanhã.`, 429);
  }
  const audience = (
    await first<{ n: number }>(
      db.prepare('SELECT COUNT(*) AS n FROM subscriptions WHERE newsroom_id = ? AND category_id = ?').bind(newsroom.id, input.categoryId),
    )
  )?.n ?? 0;

  const articleSlug = input.articleId
    ? (await first<{ slug: string }>(db.prepare('SELECT slug FROM articles WHERE id = ?').bind(input.articleId)))?.slug ?? ''
    : '';
  await gateway.sendToTopic({
    topic: topicOf(newsroom.slug, category.slug),
    title: newsroom.name,
    body: input.title,
    data: { newsroom: newsroom.slug, category: category.slug, article: articleSlug },
  });
  const id = newId();
  await db
    .prepare('INSERT INTO push_log (id, newsroom_id, category_id, category_name, article_id, title, audience, sent_by, sent_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
    .bind(id, newsroom.id, input.categoryId, category.name, input.articleId, input.title, audience, userId, now)
    .run();
  return { id, categoryName: category.name, title: input.title, audience, sentAt: now };
}

/** O app informa as editorias que o aparelho ligou; trocar a lista substitui a anterior. */
export async function saveSubscriptions(db: Db, newsroomId: string, token: string, categorySlugs: string[], now: number): Promise<number> {
  const found = categorySlugs.length
    ? await rows<{ id: string }>(
        db
          .prepare(`SELECT id FROM categories WHERE newsroom_id = ? AND slug IN (${categorySlugs.map(() => '?').join(',')})`)
          .bind(newsroomId, ...categorySlugs),
      )
    : [];
  await db.batch([
    db.prepare('DELETE FROM subscriptions WHERE newsroom_id = ? AND token = ?').bind(newsroomId, token),
    ...found.map((c) =>
      db.prepare('INSERT INTO subscriptions (newsroom_id, category_id, token, created_at) VALUES (?, ?, ?, ?)').bind(newsroomId, c.id, token, now),
    ),
  ]);
  return found.length;
}

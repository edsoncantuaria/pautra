import { slugify } from '../../lib/slug';
import { type Db, first, isUniqueViolation, newId, rows } from '../db';
import { DomainError, notFound } from '../errors';

export interface Category {
  id: string;
  slug: string;
  name: string;
  articles: number;
}

export async function listCategories(db: Db, newsroomId: string): Promise<Category[]> {
  return rows<Category>(
    db
      .prepare(
        `SELECT c.id, c.slug, c.name,
           (SELECT COUNT(*) FROM articles a WHERE a.newsroom_id = c.newsroom_id AND a.category_id = c.id AND a.status = 'published') AS articles
         FROM categories c WHERE c.newsroom_id = ? ORDER BY c.position, c.name`,
      )
      .bind(newsroomId),
  );
}

const taken = (): DomainError => new DomainError('category_taken', 'Já existe uma editoria com esse nome.', 409, 'name');

export async function createCategory(db: Db, newsroomId: string, name: string): Promise<Category> {
  const id = newId();
  const slug = slugify(name, 40);
  const next = await first<{ position: number }>(
    db.prepare('SELECT COALESCE(MAX(position), -1) + 1 AS position FROM categories WHERE newsroom_id = ?').bind(newsroomId),
  );
  try {
    await db
      .prepare('INSERT INTO categories (id, newsroom_id, slug, name, position) VALUES (?, ?, ?, ?, ?)')
      .bind(id, newsroomId, slug, name, next?.position ?? 0)
      .run();
  } catch (error) {
    if (isUniqueViolation(error)) throw taken();
    throw error;
  }
  return { id, slug, name, articles: 0 };
}

/** Renomear não muda o endereço (`slug`), para não quebrar links já publicados. */
export async function renameCategory(db: Db, newsroomId: string, id: string, name: string): Promise<void> {
  const result = await db.prepare('UPDATE categories SET name = ? WHERE newsroom_id = ? AND id = ?').bind(name, newsroomId, id).run();
  if (!result.meta.changes) throw notFound('Editoria');
}

export async function deleteCategory(db: Db, newsroomId: string, id: string): Promise<void> {
  const result = await db.prepare('DELETE FROM categories WHERE newsroom_id = ? AND id = ?').bind(newsroomId, id).run();
  if (!result.meta.changes) throw notFound('Editoria');
}

import { readMinutes } from '../../lib/reading';
import { photoUrl } from '../../lib/photo';

export type ArticleStatus = 'draft' | 'review' | 'scheduled' | 'published';

/** Linha de `articles` junto com a editoria e o espaço da capa (quando existem). */
export interface ArticleRow {
  id: string;
  slug: string;
  title: string;
  dek: string;
  body: string;
  words: number;
  category_id: string | null;
  category_name: string | null;
  category_slug: string | null;
  author_id: string | null;
  author_name: string;
  author_photo_key?: string | null;
  status: ArticleStatus;
  photo_key: string | null;
  photo_alt: string;
  photo_caption: string;
  photo_credit: string;
  focal_x: number;
  focal_y: number;
  scheduled_at: number | null;
  published_at: number | null;
  updated_at: number;
  slot?: string | null;
}

export interface Photo {
  key: string;
  url: string;
  alt: string;
  caption: string;
  credit: string;
  focalX: number;
  focalY: number;
}

export interface Article {
  id: string;
  slug: string;
  title: string;
  dek: string;
  body?: string;
  readMin: number;
  categoryId: string | null;
  categoryName: string | null;
  categorySlug: string | null;
  authorId: string | null;
  authorName: string;
  authorPhotoUrl: string | null;
  status: ArticleStatus;
  photo: Photo | null;
  scheduledAt: number | null;
  publishedAt: number | null;
  updatedAt: number;
  slot: string | null;
}

export const ARTICLE_COLUMNS = `a.id, a.slug, a.title, a.dek, a.words, a.category_id, a.author_id, a.author_name, a.status,
  a.photo_key, a.photo_alt, a.photo_caption, a.photo_credit, a.focal_x, a.focal_y, a.scheduled_at, a.published_at, a.updated_at,
  c.name AS category_name, c.slug AS category_slug, u.photo_key AS author_photo_key`;

/** Toda consulta de matéria junta a foto do autor (`u`) para a assinatura. */
export const AUTHOR_JOIN = 'LEFT JOIN users u ON u.id = a.author_id';

export function toArticle(row: ArticleRow, withBody = false): Article {
  const url = photoUrl(row.photo_key);
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    dek: row.dek,
    ...(withBody ? { body: row.body } : {}),
    readMin: readMinutes(row.words),
    categoryId: row.category_id,
    categoryName: row.category_name,
    categorySlug: row.category_slug,
    authorId: row.author_id,
    authorName: row.author_name,
    authorPhotoUrl: photoUrl(row.author_photo_key ?? null),
    status: row.status,
    photo:
      row.photo_key && url
        ? {
            key: row.photo_key,
            url,
            alt: row.photo_alt,
            caption: row.photo_caption,
            credit: row.photo_credit,
            focalX: row.focal_x,
            focalY: row.focal_y,
          }
        : null,
    scheduledAt: row.scheduled_at,
    publishedAt: row.published_at,
    updatedAt: row.updated_at,
    slot: row.slot ?? null,
  };
}

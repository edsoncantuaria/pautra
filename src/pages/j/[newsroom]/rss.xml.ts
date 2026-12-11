import type { APIRoute } from 'astro';
import { escapeHtml } from '../../../lib/markup';
import { findNewsroom, listPublished } from '../../../server/content/public';

export const prerender = false;

export const GET: APIRoute = async ({ params, locals, url }) => {
  const db = locals.runtime.env.DB;
  const newsroom = await findNewsroom(db, params.newsroom ?? '');
  if (!newsroom) return new Response('Jornal não encontrado', { status: 404 });
  const { items } = await listPublished(db, newsroom.id, { limit: 30 });
  const base = `${url.origin}/j/${newsroom.slug}`;
  const entries = items
    .map(
      (a) => `<item><title>${escapeHtml(a.title)}</title><link>${base}/materia/${a.slug}</link><guid>${base}/materia/${a.slug}</guid>` +
        `<pubDate>${new Date(a.publishedAt ?? 0).toUTCString()}</pubDate><description>${escapeHtml(a.dek)}</description></item>`,
    )
    .join('');
  const xml = `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>${escapeHtml(newsroom.name)}</title>` +
    `<link>${base}</link><description>${escapeHtml(newsroom.tagline || newsroom.name)}</description>${entries}</channel></rss>`;
  return new Response(xml, { headers: { 'content-type': 'application/rss+xml; charset=utf-8', 'x-edge-ttl': String(newsroom.cacheTtl) } });
};

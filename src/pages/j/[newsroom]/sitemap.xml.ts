import type { APIRoute } from 'astro';
import { findNewsroom, publicCategories, sitemapEntries } from '../../../server/content/public';

export const prerender = false;

export const GET: APIRoute = async ({ params, locals, url }) => {
  const db = locals.runtime.env.DB;
  const newsroom = await findNewsroom(db, params.newsroom ?? '');
  if (!newsroom) return new Response('Jornal não encontrado', { status: 404 });
  const base = `${url.origin}/j/${newsroom.slug}`;
  const [articles, categories] = await Promise.all([sitemapEntries(db, newsroom.id), publicCategories(db, newsroom.id)]);
  const entries = [
    `<url><loc>${base}</loc></url>`,
    ...categories.map((c) => `<url><loc>${base}/editoria/${c.slug}</loc></url>`),
    ...articles.map((a) => `<url><loc>${base}/materia/${a.slug}</loc><lastmod>${new Date(a.at).toISOString()}</lastmod></url>`),
  ];
  const xml = `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${entries.join('')}</urlset>`;
  return new Response(xml, { headers: { 'content-type': 'application/xml; charset=utf-8', 'x-edge-ttl': String(newsroom.cacheTtl) } });
};

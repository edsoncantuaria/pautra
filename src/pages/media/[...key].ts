import type { APIRoute } from 'astro';

export const prerender = false;

/** Serve as fotos enviadas pelo painel (R2). A chave tem UUID, então o arquivo nunca muda e pode ficar em cache longo. */
export const GET: APIRoute = async ({ params, locals, request }) => {
  const key = params.key ?? '';
  if (!/^[0-9a-f]{32}\/[0-9a-f]{32}\.(jpg|png|webp)$/.test(key)) return new Response('Não encontrada', { status: 404 });
  const object = await locals.runtime.env.MEDIA.get(key);
  if (!object) return new Response('Não encontrada', { status: 404 });
  const headers = new Headers({
    'content-type': object.httpMetadata?.contentType ?? 'application/octet-stream',
    'cache-control': 'public, max-age=31536000, immutable',
    etag: object.httpEtag,
    'x-content-type-options': 'nosniff',
  });
  if (request.headers.get('if-none-match') === object.httpEtag) return new Response(null, { status: 304, headers });
  return new Response(object.body as unknown as ReadableStream, { headers });
};

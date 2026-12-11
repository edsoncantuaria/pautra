import type { Touched } from './content/publishing';

/** Parte do `Cache` do Workers que o produto usa; os testes trocam por um mapa em memória. */
export interface EdgeCache {
  match(request: Request): Promise<Response | undefined>;
  put(request: Request, response: Response): Promise<void>;
  delete(request: Request): Promise<boolean>;
}

/** Endereços que mudam quando uma matéria sai ou entra no ar (portal e API do app). */
export function pathsToPurge(t: Touched): string[] {
  const portal = `/j/${t.newsroomSlug}`;
  const api = `/api/public/${t.newsroomSlug}`;
  return [
    portal,
    `${portal}/materia/${t.articleSlug}`,
    `${portal}/rss.xml`,
    `${portal}/sitemap.xml`,
    ...(t.categorySlug ? [`${portal}/editoria/${t.categorySlug}`, `${api}/articles?category=${t.categorySlug}`] : []),
    `${api}/home`,
    `${api}/articles`,
    `${api}/articles/${t.articleSlug}`,
  ];
}

/** Limpa o cache desta região da borda. Outras regiões expiram sozinhas pelo `s-maxage` da resposta. */
export async function purge(cache: EdgeCache | null, origin: string, touched: Touched[]): Promise<void> {
  if (!cache) return;
  const urls = new Set(touched.flatMap(pathsToPurge));
  await Promise.all([...urls].map((path) => cache.delete(new Request(origin + path))));
}

/** Serve do cache quando há cópia; senão renderiza, guarda por `ttl` segundos e devolve. */
export async function edgeCached(
  cache: EdgeCache | null,
  request: Request,
  waitUntil: (p: Promise<unknown>) => void,
  render: () => Promise<{ response: Response; ttl: number }>,
): Promise<Response> {
  if (!cache || request.method !== 'GET') return (await render()).response;
  const hit = await cache.match(request);
  if (hit) {
    const out = new Response(hit.body, hit);
    out.headers.set('x-cache', 'HIT');
    return out;
  }
  const { response, ttl } = await render();
  if (response.status !== 200) return response;
  response.headers.set('cache-control', `public, max-age=0, s-maxage=${ttl}`);
  response.headers.set('x-cache', 'MISS');
  waitUntil(cache.put(request, response.clone()));
  return response;
}

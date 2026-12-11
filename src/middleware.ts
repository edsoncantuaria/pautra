import { defineMiddleware } from 'astro:middleware';
import { edgeCached } from './server/cache';
import { sessionOf } from './server/pages';
import { edgeCache } from './server/runtime';

const isPanel = (path: string): boolean => path === '/painel' || path.startsWith('/painel/');

/**
 * Painel: sem sessão válida a pessoa volta para a entrada.
 * Portal (`/j/...`): a página vai para o cache de borda pelo tempo que o jornal escolheu em Ajustes.
 */
export const onRequest = defineMiddleware(async (context, next) => {
  const { pathname } = context.url;
  if (isPanel(pathname)) {
    const session = await sessionOf(context.request, context.locals.runtime.env.DB);
    if (!session) return context.redirect(`/entrar?de=${encodeURIComponent(pathname)}`);
    return next();
  }
  if (context.request.method !== 'GET' || !pathname.startsWith('/j/')) return next();
  const waitUntil = (promise: Promise<unknown>): void => context.locals.runtime?.ctx.waitUntil(promise);
  return edgeCached(edgeCache(), context.request, waitUntil, async () => {
    const response = await next();
    const ttl = Number(response.headers.get('x-edge-ttl') ?? 60);
    response.headers.delete('x-edge-ttl');
    return { response, ttl };
  });
});

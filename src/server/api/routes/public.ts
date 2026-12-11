import { Hono } from 'hono';
import { deviceInput } from '../../../lib/validation';
import { allow } from '../../auth/ratelimit';
import { edgeCached } from '../../cache';
import {
  type PublicNewsroom, findNewsroom, findPublished, frontSlots, listPublished, publicCategories, searchPublished,
} from '../../content/public';
import { DomainError, notFound } from '../../errors';
import { saveSubscriptions } from '../../push/service';
import { type AppEnv, type Ctx, clientIp } from '../context';
import { body } from '../middleware';

/** API pública lida pelo app Flutter. Respostas vão para o cache de borda e são limpas ao publicar. */
export const publicRoutes = new Hono<AppEnv>();

async function newsroomOf(c: Ctx): Promise<PublicNewsroom> {
  const found = await findNewsroom(c.env.DB, c.req.param('newsroom') ?? '');
  if (!found) throw notFound('Jornal');
  return found;
}

/** Roda a leitura dentro do cache de borda. `compute` devolve o JSON e o TTL configurado pelo jornal. */
function cachedJson(c: Ctx, compute: (newsroom: PublicNewsroom) => Promise<unknown>): Promise<Response> {
  const waitUntil = (p: Promise<unknown>): void => {
    try {
      c.executionCtx.waitUntil(p);
    } catch {
      void p;
    }
  };
  return edgeCached(c.var.deps.cache(), c.req.raw, waitUntil, async () => {
    const newsroom = await newsroomOf(c);
    return { response: c.json(await compute(newsroom)), ttl: newsroom.cacheTtl };
  });
}

publicRoutes.get('/:newsroom/home', (c) =>
  cachedJson(c, async (n) => {
    const [slots, latest, categories] = await Promise.all([
      frontSlots(c.env.DB, n.id),
      listPublished(c.env.DB, n.id, { limit: 12 }),
      publicCategories(c.env.DB, n.id),
    ]);
    return { newsroom: { slug: n.slug, name: n.name, tagline: n.tagline, locale: n.locale }, slots, latest: latest.items, categories };
  }),
);

publicRoutes.get('/:newsroom/articles', (c) =>
  cachedJson(c, async (n) => {
    const slug = c.req.query('category');
    const category = slug ? (await publicCategories(c.env.DB, n.id)).find((x) => x.slug === slug) : undefined;
    if (slug && !category) throw notFound('Editoria');
    return listPublished(c.env.DB, n.id, { categoryId: category?.id, after: c.req.query('after') });
  }),
);

publicRoutes.get('/:newsroom/search', (c) =>
  cachedJson(c, async (n) => ({ items: await searchPublished(c.env.DB, n.id, (c.req.query('q') ?? '').slice(0, 80)) })),
);

publicRoutes.get('/:newsroom/articles/:slug', (c) =>
  cachedJson(c, async (n) => {
    const article = await findPublished(c.env.DB, n.id, c.req.param('slug') ?? '');
    if (!article) throw notFound('Matéria');
    return article;
  }),
);

/** O aparelho informa as editorias ligadas; o servidor só guarda a conta de leitores por editoria. */
publicRoutes.put('/:newsroom/devices', async (c) => {
  const { deps } = c.var;
  if (!(await allow(c.env.DB, 'device', clientIp(c), deps.now()))) {
    throw new DomainError('rate_limited', 'Muitas tentativas. Tente de novo em alguns minutos.', 429);
  }
  const newsroom = await newsroomOf(c);
  const input = await body(c, deviceInput);
  const saved = await saveSubscriptions(c.env.DB, newsroom.id, input.token, input.categories, deps.now());
  return c.json({ ok: true, categories: saved });
});

import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { publishDue } from '../../src/server/content/publishing';
import { listPublished, searchPublished } from '../../src/server/content/public';
import { type Harness, NOW, createHarness, signUp } from '../helpers/api';
import { type TestWorld, createWorld } from '../helpers/db';

/** Jornada entre telas: o mesmo dado criado no painel precisa aparecer em cada superfície que o lê. */
let world: TestWorld;
let h: Harness;
let cookie: string;
let other: string;
let slug: string;
let newsroomId: string;
let categoryId: string;
let categorySlug: string;

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- corpo de resposta arbitrário nos testes
const json = async (res: Response): Promise<any> => res.json();
const publicGet = (path: string) => h.call(`/api/public/${slug}${path}`);

beforeAll(async () => {
  world = await createWorld();
  h = createHarness(world.env);
  cookie = await signUp(h);
  other = await signUp(h, 'rui@diario.test', 'Diário do Porto');
  const me = await json(await h.call('/api/me', { cookie }));
  slug = me.newsroom.slug;
  newsroomId = me.newsroom.id;
  const first = (await json(await h.call('/api/newsroom/categories', { cookie }))).items[0];
  categoryId = first.id;
  categorySlug = first.slug;
});
afterAll(() => world.close());

async function draft(title: string): Promise<{ id: string; slug: string }> {
  const created = await json(
    await h.call('/api/articles', { json: { title, dek: `Resumo de ${title}`, body: `Texto de ${title}. `.repeat(20), categoryId }, cookie }),
  );
  return { id: created.id, slug: created.slug };
}

describe('jornada da matéria', () => {
  it('matéria nova fica fora do portal até publicar e depois aparece na capa, editoria, busca, feed e API do app', async () => {
    const a = await draft('Ponte reabre ao tráfego no centro');
    expect((await publicGet(`/articles/${a.slug}`)).status).toBe(404);
    // a busca é cacheada pelo TTL do jornal (sem purge por termo); a regra de visibilidade é checada direto na consulta
    expect(await searchPublished(world.db, newsroomId, 'ponte')).toEqual([]);

    h.clock.now += 1000;
    expect((await h.call(`/api/articles/${a.id}/publish`, { json: { slot: 'manchete' }, cookie })).status).toBe(200);

    const home = await json(await publicGet('/home'));
    expect(home.slots.manchete.slug).toBe(a.slug);
    expect(home.latest.map((x: { slug: string }) => x.slug)).toContain(a.slug);
    expect((await json(await publicGet(`/articles?category=${categorySlug}`))).items.map((x: { slug: string }) => x.slug)).toContain(a.slug);
    expect((await json(await publicGet('/search?q=ponte'))).items.map((x: { slug: string }) => x.slug)).toContain(a.slug);
    expect((await publicGet(`/articles/${a.slug}`)).status).toBe(200);
    // RSS e sitemap leem a mesma lista de publicadas
    expect((await listPublished(world.db, newsroomId, { limit: 30 })).items.map((x) => x.slug)).toContain(a.slug);
  });

  it('retirar do ar tira a matéria de todas as superfícies e a devolve a rascunho', async () => {
    const a = await draft('Matéria que sai do ar depois');
    await h.call(`/api/articles/${a.id}/publish`, { json: { slot: null }, cookie });
    expect((await publicGet(`/articles/${a.slug}`)).status).toBe(200);
    h.cache.store.clear();
    expect((await h.call(`/api/articles/${a.id}/unpublish`, { json: {}, cookie })).status).toBe(200);
    expect((await publicGet(`/articles/${a.slug}`)).status).toBe(404);
    expect((await json(await publicGet('/search?q=sai%20do%20ar'))).items).toHaveLength(0);
    expect((await listPublished(world.db, newsroomId, { limit: 30 })).items.map((x) => x.slug)).not.toContain(a.slug);
    expect((await json(await h.call(`/api/articles/${a.id}`, { cookie }))).status).toBe('draft');
  });

  it('agendar não publica antes da hora; no horário entra na capa e no feed; remarcar e cancelar mudam o destino', async () => {
    const a = await draft('Votação agendada para amanhã cedo');
    const at = NOW + 3_600_000;
    await h.call(`/api/articles/${a.id}/schedule`, { json: { at }, cookie });
    expect((await publicGet(`/articles/${a.slug}`)).status).toBe(404);
    expect(await publishDue(world.db, at - 1000)).toEqual([]);

    const later = at + 7_200_000;
    expect((await json(await h.call(`/api/articles/${a.id}/schedule`, { json: { at: later }, cookie }))).status).toBe('scheduled');
    expect(await publishDue(world.db, at + 1000)).toEqual([]);
    expect((await publishDue(world.db, later + 1000)).map((t) => t.articleSlug)).toContain(a.slug);
    h.cache.store.clear();
    expect((await publicGet(`/articles/${a.slug}`)).status).toBe(200);
    expect((await listPublished(world.db, newsroomId, { limit: 30 })).items.map((x) => x.slug)).toContain(a.slug);

    const b = await draft('Agendada e cancelada');
    await h.call(`/api/articles/${b.id}/schedule`, { json: { at: NOW + 9_000_000 }, cookie });
    await h.call(`/api/articles/${b.id}/status`, { json: { status: 'draft' }, cookie });
    await publishDue(world.db, NOW + 99_000_000);
    expect((await publicGet(`/articles/${b.slug}`)).status).toBe(404);
  });

  it('isolamento: outro jornal nem vê nem edita a matéria, e sem sessão a API responde 401', async () => {
    const a = await draft('Matéria só deste jornal');
    expect((await h.call(`/api/articles/${a.id}`, { cookie: other })).status).toBe(404);
    expect((await h.call(`/api/articles/${a.id}`, { method: 'DELETE', cookie: other })).status).toBe(404);
    expect((await h.call(`/api/articles/${a.id}/publish`, { json: { slot: null }, cookie: other })).status).toBe(404);
    expect((await h.call(`/api/articles/${a.id}`)).status).toBe(401);
    expect((await h.call('/api/me')).status).toBe(401);
  });

  it('apagar remove a matéria da fila e do portal', async () => {
    const a = await draft('Matéria apagada depois de publicada');
    await h.call(`/api/articles/${a.id}/publish`, { json: { slot: null }, cookie });
    h.cache.store.clear();
    expect((await h.call(`/api/articles/${a.id}`, { method: 'DELETE', cookie })).status).toBeLessThan(300);
    h.cache.store.clear();
    expect((await publicGet(`/articles/${a.slug}`)).status).toBe(404);
    expect((await h.call(`/api/articles/${a.id}`, { cookie })).status).toBe(404);
  });
});

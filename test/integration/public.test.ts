import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { listPublished, searchExpression, searchPublished } from '../../src/server/content/public';
import { type Harness, createHarness, signUp } from '../helpers/api';
import { type TestWorld, createWorld } from '../helpers/db';

let world: TestWorld;
let h: Harness;
let cookie: string;
let newsroomId: string;
let categories: { id: string; slug: string }[];

async function publish(title: string, categoryIndex = 0, slot: string | null = null): Promise<string> {
  const created = await (
    await h.call('/api/articles', {
      json: { title, dek: `Resumo de ${title}`, body: `Texto de ${title}. `.repeat(30), categoryId: categories[categoryIndex]?.id },
      cookie,
    })
  ).json();
  h.clock.now += 1000;
  await h.call(`/api/articles/${created.id}/publish`, { json: { slot }, cookie });
  return created.id as string;
}

beforeAll(async () => {
  world = await createWorld();
  h = createHarness(world.env);
  cookie = await signUp(h);
  newsroomId = (await (await h.call('/api/me', { cookie })).json()).newsroom.id;
  categories = (await (await h.call('/api/newsroom/categories', { cookie })).json()).items;
  for (let i = 1; i <= 8; i += 1) await publish(`Notícia número ${i} da cidade`, 0);
  await publish('Orçamento de 2027 aprovado na Câmara', 1);
});
afterAll(() => world.close());

describe('leitura pública', () => {
  it('pagina por cursor sem repetir nem pular matérias', async () => {
    const first = await listPublished(world.db, newsroomId, { categoryId: categories[0]?.id, limit: 3 });
    const second = await listPublished(world.db, newsroomId, { categoryId: categories[0]?.id, limit: 3, after: first.next });
    const third = await listPublished(world.db, newsroomId, { categoryId: categories[0]?.id, limit: 3, after: second.next });
    const titles = [...first.items, ...second.items, ...third.items].map((a) => a.title);
    expect(titles).toHaveLength(8);
    expect(new Set(titles).size).toBe(8);
    expect(titles[0]).toBe('Notícia número 8 da cidade');
    expect(third.next).toBeNull();
  });

  it('ignora cursor malformado em vez de quebrar a consulta', async () => {
    const page = await listPublished(world.db, newsroomId, { after: "1' OR '1'='1", limit: 2 });
    expect(page.items).toHaveLength(2);
  });

  it('busca por prefixo, sem acento e só no jornal certo', async () => {
    const hits = await searchPublished(world.db, newsroomId, 'orcamento camar');
    expect(hits.map((a) => a.title)).toEqual(['Orçamento de 2027 aprovado na Câmara']);
    const other = await signUp(h, 'o@x.test', 'Outro Portal');
    const otherId = (await (await h.call('/api/me', { cookie: other })).json()).newsroom.id;
    expect(await searchPublished(world.db, otherId, 'orcamento')).toEqual([]);
  });

  it('termos do leitor não viram sintaxe de busca', () => {
    expect(searchExpression('abc', 'NOT "x" OR *')).toBe('nid:"abc" AND "NOT"* AND "x"* AND "OR"*');
    expect(searchExpression('abc', '   ')).toBeNull();
  });

  it('não lista matéria retirada do ar nem rascunho', async () => {
    const id = await publish('Matéria que será retirada');
    await h.call(`/api/articles/${id}/unpublish`, { json: {}, cookie });
    expect((await searchPublished(world.db, newsroomId, 'retirada'))).toEqual([]);
  });
});

describe('API do app e cache de borda', () => {
  it('home traz capa, últimas e editorias; segunda leitura vem do cache', async () => {
    await publish('Manchete da edição', 0, 'manchete');
    const a = await h.call('/api/public/gazeta-do-vale/home');
    expect(a.status).toBe(200);
    expect(a.headers.get('x-cache')).toBe('MISS');
    expect(a.headers.get('cache-control')).toContain('s-maxage=60');
    const body = await a.json();
    expect(body.slots.manchete.title).toBe('Manchete da edição');
    expect(body.categories.length).toBeGreaterThan(3);
    expect(body.latest[0].body).toBeUndefined();
    const b = await h.call('/api/public/gazeta-do-vale/home');
    expect(b.headers.get('x-cache')).toBe('HIT');
  });

  it('publicar limpa o cache e a matéria nova aparece na leitura seguinte', async () => {
    await h.call('/api/public/gazeta-do-vale/home');
    await publish('Furo de reportagem recém-publicado', 0, 'c1');
    const res = await h.call('/api/public/gazeta-do-vale/home');
    expect(res.headers.get('x-cache')).toBe('MISS');
    expect((await res.json()).slots.c1.title).toBe('Furo de reportagem recém-publicado');
  });

  it('jornal inexistente devolve 404 e não fica em cache', async () => {
    const res = await h.call('/api/public/nao-existe/home');
    expect(res.status).toBe(404);
    expect(res.headers.get('x-cache')).toBeNull();
  });

  it('artigo por endereço traz o texto; categoria inválida dá 404', async () => {
    const list = await (await h.call('/api/public/gazeta-do-vale/articles?category=cidade')).json();
    const full = await (await h.call(`/api/public/gazeta-do-vale/articles/${list.items[0].slug}`)).json();
    expect(full.body).toContain('Texto de');
    expect((await h.call('/api/public/gazeta-do-vale/articles?category=nada')).status).toBe(404);
  });
});

describe('push', () => {
  const device = (token: string, cats: string[]) =>
    h.call('/api/public/gazeta-do-vale/devices', { method: 'PUT', json: { token, categories: cats } });

  it('conta leitores por editoria quando o app informa as escolhas', async () => {
    expect((await device('t'.repeat(30), ['cidade', 'esporte'])).status).toBe(200);
    expect((await device('u'.repeat(30), ['cidade'])).status).toBe(200);
    const overview = await (await h.call('/api/newsroom/push', { cookie })).json();
    const city = overview.categories.find((c: { name: string }) => c.name === 'Cidade');
    expect(city.audience).toBe(2);
  });

  it('trocar a lista substitui a anterior e rejeita editoria inválida', async () => {
    await device('t'.repeat(30), ['saude']);
    const city = (await (await h.call('/api/newsroom/push', { cookie })).json()).categories.find((c: { name: string }) => c.name === 'Cidade');
    expect(city.audience).toBe(1);
    expect((await device('curto', ['cidade'])).status).toBe(400);
    expect((await device('x'.repeat(30), ['NÃO válido'])).status).toBe(400);
  });

  it('envia ao tópico da editoria, registra no histórico e respeita 3 por dia', async () => {
    const send = () => h.call('/api/newsroom/push', { json: { categoryId: categories[0]?.id, title: 'Ponte do Rio Pardo reabre na sexta' }, cookie });
    const first = await send();
    expect(first.status).toBe(201);
    expect(h.pushes.at(-1)).toMatchObject({ topic: 'gazeta-do-vale__cidade', body: 'Ponte do Rio Pardo reabre na sexta' });
    await send();
    await send();
    const blocked = await send();
    expect(blocked.status).toBe(429);
    const overview = await (await h.call('/api/newsroom/push', { cookie })).json();
    expect(overview.history).toHaveLength(3);
  });

  it('valida o texto do aviso e falha de forma visível sem provedor', async () => {
    const short = await h.call('/api/newsroom/push', { json: { categoryId: categories[1]?.id, title: 'curto' }, cookie });
    expect(short.status).toBe(400);
    const noPush = createHarness(world.env, { push: false });
    const res = await noPush.call('/api/newsroom/push', { json: { categoryId: categories[1]?.id, title: 'Aviso válido de teste' }, cookie });
    expect(res.status).toBe(503);
  });
});

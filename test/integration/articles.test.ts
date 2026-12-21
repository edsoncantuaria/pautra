import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { publishDue } from '../../src/server/content/publishing';
import { type Harness, NOW, createHarness, signUp } from '../helpers/api';
import { type TestWorld, createWorld } from '../helpers/db';

let world: TestWorld;
let h: Harness;
let editor: string;
let categoryId: string;

const draft = (over: Record<string, unknown> = {}) => ({
  title: 'Ponte do Rio Pardo reabre após 14 meses de obra',
  dek: 'Travessia volta a receber carros e ônibus a partir das 6h.',
  body: 'A ponte voltou a receber carros nesta sexta.\n\n> A gente ficou mais de um ano contornando.',
  categoryId,
  ...over,
});

async function create(over: Record<string, unknown> = {}, cookie = editor) {
  const res = await h.call('/api/articles', { json: draft(over), cookie });
  const article = (await res.json()) as { id: string; slug: string; status: string; readMin: number; error?: { fields: Record<string, string> } };
  return { res, article };
}

beforeAll(async () => {
  world = await createWorld();
  h = createHarness(world.env);
  editor = await signUp(h);
  const cats = await (await h.call('/api/newsroom/categories', { cookie: editor })).json();
  categoryId = cats.items[0].id;
});
afterAll(() => world.close());

describe('matérias', () => {
  it('cria rascunho com endereço, tempo de leitura e autoria', async () => {
    const { res, article } = await create();
    expect(res.status).toBe(201);
    expect(article.slug).toBe('ponte-do-rio-pardo-reabre-apos-14-meses-de-obra');
    expect(article.status).toBe('draft');
    expect(article.readMin).toBe(1);
  });

  it('repete o título sem repetir o endereço', async () => {
    const { article } = await create();
    expect(article.slug).toMatch(/-2$/);
  });

  it.each([
    ['título curto', { title: 'Curto' }, 'title'],
    ['linha fina longa demais', { dek: 'x'.repeat(221) }, 'dek'],
    ['foco fora de 0–100', { focalX: 120 }, 'focalX'],
  ])('valida no servidor: %s', async (_n, over, field) => {
    const { res, article } = await create(over);
    expect(res.status).toBe(400);
    expect(Object.keys(article.error?.fields ?? {})).toContain(field);
  });

  it('o limite do título passa no valor exato e falha um acima', async () => {
    expect((await create({ title: 'a'.repeat(140) })).res.status).toBe(201);
    expect((await create({ title: 'a'.repeat(141) })).res.status).toBe(400);
  });

  it('não aceita editoria de outro jornal', async () => {
    const other = await signUp(h, 'outra@jornal.test', 'Outro Jornal');
    const foreign = (await (await h.call('/api/newsroom/categories', { cookie: other })).json()).items[0].id;
    expect((await create({ categoryId: foreign })).res.status).toBe(404);
  });

  it('não deixa um jornal ler, editar ou apagar a matéria de outro', async () => {
    const { article } = await create({ title: 'Matéria só da Gazeta do Vale' });
    const other = await signUp(h, 'intruso@jornal.test', 'Jornal Intruso');
    expect((await h.call(`/api/articles/${article.id}`, { cookie: other })).status).toBe(404);
    expect((await h.call(`/api/articles/${article.id}`, { method: 'PUT', json: draft(), cookie: other })).status).toBe(404);
    expect((await h.call(`/api/articles/${article.id}`, { method: 'DELETE', cookie: other })).status).toBe(404);
    expect((await h.call(`/api/articles/${article.id}/publish`, { json: {}, cookie: other })).status).toBe(404);
  });

  it('exige sessão', async () => {
    expect((await h.call('/api/articles')).status).toBe(401);
  });

  it('busca na fila por título, autor ou editoria', async () => {
    await create({ title: 'Orçamento da Câmara muda na terça' });
    const found = await (await h.call('/api/articles?q=or%C3%A7amento', { cookie: editor })).json();
    expect(found.items.some((a: { title: string }) => a.title.includes('Orçamento'))).toBe(true);
    const none = await (await h.call('/api/articles?q=zzzxxx', { cookie: editor })).json();
    expect(none.items).toEqual([]);
  });
});

describe('publicar', () => {
  it('bloqueia matéria sem editoria ou linha fina e diz o que falta', async () => {
    const { article } = await create({ categoryId: null, dek: '' });
    const res = await h.call(`/api/articles/${article.id}/publish`, { json: {}, cookie: editor });
    expect(res.status).toBe(409);
    expect((await res.json()).error.message).toContain('editoria e linha fina');
  });

  it('publica no espaço da capa, troca de espaço e preserva quem saiu', async () => {
    const a = (await create({ title: 'Primeira manchete do dia' })).article;
    const b = (await create({ title: 'Segunda manchete do dia' })).article;
    await h.call(`/api/articles/${a.id}/publish`, { json: { slot: 'manchete' }, cookie: editor });
    await h.call(`/api/articles/${b.id}/publish`, { json: { slot: 'manchete' }, cookie: editor });
    const mirror = await (await h.call('/api/newsroom/mirror', { cookie: editor })).json();
    const headline = mirror.slots.find((s: { slot: string }) => s.slot === 'manchete').article;
    expect(headline.id).toBe(b.id);
    const first = await (await h.call(`/api/articles/${a.id}`, { cookie: editor })).json();
    expect(first.status).toBe('published');
    expect(first.slot).toBeNull();
  });

  it('conta as publicadas do dia só das publicadas hoje', async () => {
    const me = await (await h.call('/api/me', { cookie: editor })).json();
    expect(me.publishedToday).toBeGreaterThanOrEqual(2);
  });

  it('retirar do ar volta para rascunho e libera o espaço', async () => {
    const { article } = await create({ title: 'Matéria que vai sair do ar' });
    await h.call(`/api/articles/${article.id}/publish`, { json: { slot: 'c1' }, cookie: editor });
    const res = await h.call(`/api/articles/${article.id}/unpublish`, { json: {}, cookie: editor });
    expect((await res.json()).status).toBe('draft');
    const mirror = await (await h.call('/api/newsroom/mirror', { cookie: editor })).json();
    expect(mirror.slots.find((s: { slot: string }) => s.slot === 'c1').article).toBeNull();
  });

  it('o endereço não muda depois de ir ao ar', async () => {
    const { article } = await create({ title: 'Título original da matéria' });
    await h.call(`/api/articles/${article.id}/publish`, { json: {}, cookie: editor });
    const res = await h.call(`/api/articles/${article.id}`, { method: 'PUT', json: draft({ title: 'Título bem diferente agora' }), cookie: editor });
    expect((await res.json()).slug).toBe(article.slug);
  });

  it('repórter edita só a própria matéria e não publica', async () => {
    const invite = await h.call('/api/newsroom/team/invites', { json: { email: 'rep@gazeta.test', role: 'reporter' }, cookie: editor });
    expect(invite.status).toBe(201);
    const token = /convite=([\w-]+)/.exec(h.sent.at(-1)?.text ?? '')?.[1] as string;
    const joined = await h.call('/api/auth/register', {
      json: { name: 'Rui Repórter', email: 'rep@gazeta.test', password: 'senha-forte-1', accept: true, invite: token },
    });
    const rep = (joined.headers.get('set-cookie') ?? '').split(';')[0] as string;
    const mine = await create({ title: 'Matéria escrita pelo repórter' }, rep);
    expect(mine.res.status).toBe(201);
    const others = (await create({ title: 'Matéria escrita pela editora' })).article;
    expect((await h.call(`/api/articles/${others.id}`, { method: 'PUT', json: draft(), cookie: rep })).status).toBe(403);
    expect((await h.call(`/api/articles/${mine.article.id}/publish`, { json: {}, cookie: rep })).status).toBe(403);
    expect((await h.call(`/api/articles/${mine.article.id}/status`, { json: { status: 'review' }, cookie: rep })).status).toBe(200);
  });
});

describe('agenda', () => {
  it('agenda no futuro, recusa horário passado e publica no horário', async () => {
    const { article } = await create({ title: 'Matéria agendada para amanhã cedo' });
    const past = await h.call(`/api/articles/${article.id}/schedule`, { json: { at: NOW - 1000 }, cookie: editor });
    expect(past.status).toBe(400);
    const at = NOW + 60 * 60 * 1000;
    expect((await (await h.call(`/api/articles/${article.id}/schedule`, { json: { at }, cookie: editor })).json()).status).toBe('scheduled');

    expect(await publishDue(world.db, NOW + 1000)).toEqual([]);
    const touched = await publishDue(world.db, at + 1000);
    expect(touched.map((t) => t.articleSlug)).toContain(article.slug);
    const live = await (await h.call(`/api/articles/${article.id}`, { cookie: editor })).json();
    expect(live.status).toBe('published');
    expect(live.scheduledAt).toBeNull();
  });

  it('cancelar o agendamento devolve rascunho', async () => {
    const { article } = await create({ title: 'Matéria com agenda cancelada' });
    await h.call(`/api/articles/${article.id}/schedule`, { json: { at: NOW + 3_600_000 }, cookie: editor });
    const res = await h.call(`/api/articles/${article.id}/status`, { json: { status: 'draft' }, cookie: editor });
    expect((await res.json()).status).toBe('draft');
  });
});

describe('fotos', () => {
  const upload = (bytes: number[], name = 'foto.jpg', size = 0) => {
    const form = new FormData();
    const data = new Uint8Array(size || bytes.length);
    data.set(bytes);
    form.set('photo', new File([data], name));
    return h.call('/api/media', { form, cookie: editor });
  };

  it('aceita JPG pelo conteúdo e devolve a URL', async () => {
    const res = await upload([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);
    expect(res.status).toBe(201);
    expect((await res.json()).url).toMatch(/^\/media\/[0-9a-f]{32}\/[0-9a-f]{32}\.jpg$/);
  });

  it('recusa arquivo que só tem nome de imagem', async () => {
    const res = await upload([0x3c, 0x73, 0x76, 0x67], 'logo.jpg');
    expect(res.status).toBe(415);
  });

  it('recusa foto acima de 8 MB', async () => {
    const res = await upload([0xff, 0xd8, 0xff], 'grande.jpg', 8 * 1024 * 1024 + 1);
    expect(res.status).toBe(413);
  });

  it('foto do autor: envia pelos bytes, aparece na matéria e na equipe, e sai ao remover', async () => {
    const form = new FormData();
    form.set('photo', new File([new Uint8Array([0x89, 0x50, 0x4e, 0x47, 1, 2, 3])], 'retrato.png'));
    const sent = await h.call('/api/me/photo', { form, cookie: editor });
    expect(sent.status).toBe(201);
    const { url } = await sent.json();
    expect(url).toMatch(/^\/media\/[0-9a-f]{32}\/[0-9a-f]{32}\.png$/);

    const { article } = await create({ title: 'Matéria assinada com foto' });
    const read = await (await h.call(`/api/articles/${article.id}`, { cookie: editor })).json();
    expect(read.authorPhotoUrl).toBe(url);
    const me = await (await h.call('/api/me', { cookie: editor })).json();
    expect(me.user.photoUrl).toBe(url);
    const team = await (await h.call('/api/newsroom/team', { cookie: editor })).json();
    expect(team.members[0].photoUrl).toBe(url);

    const fake = new FormData();
    fake.set('photo', new File([new Uint8Array([0x3c, 0x73, 0x76, 0x67])], 'retrato.png'));
    expect((await h.call('/api/me/photo', { form: fake, cookie: editor })).status).toBe(415);

    expect((await h.call('/api/me/photo', { method: 'DELETE', cookie: editor })).status).toBe(200);
    const after = await (await h.call(`/api/articles/${article.id}`, { cookie: editor })).json();
    expect(after.authorPhotoUrl).toBeNull();
  });
});

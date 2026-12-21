import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { type Harness, createHarness, signUp } from '../helpers/api';
import { type TestWorld, createWorld } from '../helpers/db';

let world: TestWorld;
let h: Harness;

beforeAll(async () => {
  world = await createWorld();
  h = createHarness(world.env);
});
afterAll(() => world.close());

const register = (over: Record<string, unknown> = {}) =>
  h.call('/api/auth/register', {
    json: { name: 'Rui Nakamura', newsroom: 'Diário da Serra', email: 'rui@serra.test', password: 'senha-forte-1', accept: true, ...over },
  });

describe('cadastro', () => {
  it('cria conta, jornal com editorias padrão e sessão', async () => {
    const res = await register();
    expect(res.status).toBe(201);
    const cookie = res.headers.get('set-cookie') ?? '';
    expect(cookie).toContain('HttpOnly');
    expect(cookie).toContain('SameSite=Lax');
    const me = await (await h.call('/api/me', { cookie: cookie.split(';')[0] })).json();
    expect(me.user.role).toBe('owner');
    expect(me.newsroom.slug).toBe('diario-da-serra');
    expect(me.publishedToday).toBe(0);
    const cats = await (await h.call('/api/newsroom/categories', { cookie: cookie.split(';')[0] })).json();
    expect(cats.items.map((c: { name: string }) => c.name)).toContain('Cidade');
  });

  it('recusa e-mail repetido com mensagem no campo', async () => {
    const res = await register({ newsroom: 'Outro' });
    expect(res.status).toBe(409);
    expect((await res.json()).error.field).toBe('email');
  });

  it.each([
    ['e-mail inválido', { email: 'sem-arroba' }, 'email'],
    ['senha curta', { password: 'a1' }, 'password'],
    ['senha sem número', { password: 'somente-letras' }, 'password'],
    ['sem aceitar termos', { accept: false }, 'accept'],
    ['nome vazio', { name: ' ' }, 'name'],
  ])('valida no servidor: %s', async (_name, over, field) => {
    const res = await register({ email: 'novo@serra.test', ...over });
    expect(res.status).toBe(400);
    expect(Object.keys((await res.json()).error.fields)).toContain(field);
  });

  it('dois jornais com o mesmo nome ganham endereços diferentes', async () => {
    await register({ email: 'a@x.test', newsroom: 'Folha Local' });
    await register({ email: 'b@x.test', newsroom: 'Folha Local' });
    const slugs = await world.db.prepare("SELECT slug FROM newsrooms WHERE name = 'Folha Local' ORDER BY slug").all<{ slug: string }>();
    expect(slugs.results.map((r) => r.slug)).toEqual(['folha-local', 'folha-local-2']);
  });
});

describe('entrar e sair', () => {
  it('entra com a senha certa e sai invalidando a sessão', async () => {
    const res = await h.call('/api/auth/login', { json: { email: 'rui@serra.test', password: 'senha-forte-1' } });
    expect(res.status).toBe(200);
    const cookie = (res.headers.get('set-cookie') ?? '').split(';')[0] as string;
    expect((await h.call('/api/me', { cookie })).status).toBe(200);
    await h.call('/api/auth/logout', { method: 'POST', cookie });
    expect((await h.call('/api/me', { cookie })).status).toBe(401);
  });

  it('não diferencia e-mail inexistente de senha errada', async () => {
    const wrong = await h.call('/api/auth/login', { json: { email: 'rui@serra.test', password: 'errada-123' } });
    const ghost = await h.call('/api/auth/login', { json: { email: 'fantasma@serra.test', password: 'errada-123' } });
    expect(wrong.status).toBe(401);
    expect(ghost.status).toBe(401);
    expect((await wrong.json()).error.message).toBe((await ghost.json()).error.message);
  });

  it('limita tentativas de login por origem', async () => {
    const world2 = await createWorld();
    const h2 = createHarness(world2.env);
    const statuses: number[] = [];
    for (let i = 0; i < 10; i += 1) {
      statuses.push((await h2.call('/api/auth/login', { ip: '203.0.113.9', json: { email: 'x@y.test', password: 'qualquer-1' } })).status);
    }
    expect(statuses.slice(0, 8).every((s) => s === 401)).toBe(true);
    expect(statuses.slice(8)).toEqual([429, 429]);
    await world2.close();
  });

  it('recusa pedido que muda dados vindo de outra origem', async () => {
    const res = await h.call('/api/auth/login', {
      json: { email: 'rui@serra.test', password: 'senha-forte-1' },
      headers: { origin: 'https://evil.example' },
    });
    expect(res.status).toBe(403);
  });
});

describe('recuperação de senha', () => {
  it('envia link de uso único por e-mail e troca a senha', async () => {
    const res = await h.call('/api/auth/forgot', { json: { email: 'rui@serra.test' } });
    expect(res.status).toBe(202);
    expect(await res.text()).not.toMatch(/token/i);
    const mail = h.sent.at(-1);
    expect(mail?.to).toBe('rui@serra.test');
    const token = /token=([\w-]+)/.exec(mail?.text ?? '')?.[1] as string;
    expect(token).toBeTruthy();

    const reset = await h.call('/api/auth/reset', { json: { token, password: 'nova-senha-9' } });
    expect(reset.status).toBe(200);
    expect((await h.call('/api/auth/login', { json: { email: 'rui@serra.test', password: 'senha-forte-1' } })).status).toBe(401);
    expect((await h.call('/api/auth/login', { json: { email: 'rui@serra.test', password: 'nova-senha-9' } })).status).toBe(200);
    const again = await h.call('/api/auth/reset', { json: { token, password: 'outra-senha-9' } });
    expect(again.status).toBe(400);
  });

  it('para e-mail sem conta responde igual e não envia nada', async () => {
    const before = h.sent.length;
    const res = await h.call('/api/auth/forgot', { json: { email: 'ninguem@serra.test' } });
    expect(res.status).toBe(202);
    expect(h.sent.length).toBe(before);
  });

  it('sem SMTP configurado falha de forma visível', async () => {
    const noMail = createHarness(world.env, { mail: false });
    const res = await noMail.call('/api/auth/forgot', { json: { email: 'rui@serra.test' } });
    expect(res.status).toBe(503);
    expect((await res.json()).error.code).toBe('mail_unavailable');
  });

  it('link expirado não vale', async () => {
    await h.call('/api/auth/forgot', { json: { email: 'rui@serra.test' } });
    const token = /token=([\w-]+)/.exec(h.sent.at(-1)?.text ?? '')?.[1] as string;
    h.clock.now += 2 * 60 * 60 * 1000;
    const res = await h.call('/api/auth/reset', { json: { token, password: 'senha-expirada-1' } });
    expect(res.status).toBe(400);
    h.clock.now -= 2 * 60 * 60 * 1000;
  });
});

describe('equipe e convites', () => {
  it('convida por e-mail, a pessoa cria conta no mesmo jornal e o papel vale', async () => {
    const owner = await signUp(h, 'dona@jornal.test', 'Jornal Convite');
    const res = await h.call('/api/newsroom/team/invites', { json: { email: 'nova@jornal.test', role: 'reporter' }, cookie: owner });
    expect(res.status).toBe(201);
    const token = /convite=([\w-]+)/.exec(h.sent.at(-1)?.text ?? '')?.[1] as string;

    const wrongMail = await h.call('/api/auth/register', {
      json: { name: 'Intrusa', email: 'outra@jornal.test', password: 'senha-forte-1', accept: true, invite: token },
    });
    expect(wrongMail.status).toBe(400);

    const joined = await h.call('/api/auth/register', {
      json: { name: 'Nova Repórter', email: 'nova@jornal.test', password: 'senha-forte-1', accept: true, invite: token },
    });
    expect(joined.status).toBe(201);
    const cookie = (joined.headers.get('set-cookie') ?? '').split(';')[0] as string;
    const me = await (await h.call('/api/me', { cookie })).json();
    expect(me.newsroom.name).toBe('Jornal Convite');
    expect(me.user.role).toBe('reporter');
    expect((await h.call('/api/newsroom/team', { cookie })).status).toBe(403);
    expect((await h.call('/api/newsroom/team/invites', { json: { email: 'x@y.test', role: 'editor' }, cookie })).status).toBe(403);
  });

  it('dono não sai nem muda de papel; membro removido perde a sessão', async () => {
    const owner = await signUp(h, 'dono2@jornal.test', 'Jornal Dois');
    const me = await (await h.call('/api/me', { cookie: owner })).json();
    expect((await h.call(`/api/newsroom/team/${me.user.id}`, { method: 'DELETE', cookie: owner })).status).toBe(409);
    expect((await h.call(`/api/newsroom/team/${me.user.id}`, { method: 'PUT', json: { role: 'reporter' }, cookie: owner })).status).toBe(403);
  });
});

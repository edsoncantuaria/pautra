import { createApi } from '../../src/server/api/app';
import type { Deps } from '../../src/server/api/context';
import type { EdgeCache } from '../../src/server/cache';
import type { Mail } from '../../src/server/mail/smtp';
import type { Env } from '../../src/env';

export const NOW = Date.UTC(2026, 11, 11, 15, 0, 0); // 11/12/2026 12:00 em Brasília

export class MemoryCache implements EdgeCache {
  store = new Map<string, Response>();
  async match(request: Request) {
    return this.store.get(request.url)?.clone();
  }
  async put(request: Request, response: Response) {
    this.store.set(request.url, response);
  }
  async delete(request: Request) {
    return this.store.delete(request.url);
  }
}

export interface Harness {
  clock: { now: number };
  sent: Mail[];
  pushes: { topic: string; title: string; body: string; data: Record<string, string> }[];
  cache: MemoryCache;
  call: (path: string, init?: { ip?: string; method?: string; json?: unknown; cookie?: string; headers?: Record<string, string>; form?: FormData }) => Promise<Response>;
}

export function createHarness(env: Env, opts: { mail?: boolean; push?: boolean } = {}): Harness {
  const clock = { now: NOW };
  const sent: Mail[] = [];
  const pushes: Harness['pushes'] = [];
  const cache = new MemoryCache();
  const deps: Deps = {
    now: () => clock.now,
    mailer: () => (opts.mail === false ? null : { send: async (m) => void sent.push(m) }),
    pushGateway: () => (opts.push === false ? null : { sendToTopic: async (m) => void pushes.push(m) }),
    cache: () => cache,
  };
  const api = createApi(deps);
  let calls = 0;
  const call: Harness['call'] = (path, init = {}) => {
    // cada chamada vem de um IP diferente, a não ser que o teste fixe um para exercitar o limite
    calls += 1;
    const headers: Record<string, string> = { 'cf-connecting-ip': init.ip ?? `10.0.${Math.floor(calls / 250)}.${calls % 250}`, ...(init.headers ?? {}) };
    if (init.cookie) headers.cookie = init.cookie;
    if (init.json !== undefined) headers['content-type'] = 'application/json';
    return Promise.resolve(
      api.request(`http://localhost:4321${path}`, {
        method: init.method ?? (init.json !== undefined || init.form ? 'POST' : 'GET'),
        headers,
        body: init.form ?? (init.json !== undefined ? JSON.stringify(init.json) : undefined),
      }, env),
    );
  };
  return { clock, sent, pushes, cache, call };
}

/** Cria conta + jornal pela API e devolve o cookie da sessão. */
export async function signUp(h: Harness, email = 'helena@gazeta.test', newsroom = 'Gazeta do Vale'): Promise<string> {
  const res = await h.call('/api/auth/register', {
    json: { name: 'Helena Duarte', newsroom, email, password: 'senha-forte-1', accept: true },
  });
  if (res.status !== 201) throw new Error(`register ${res.status}: ${await res.text()}`);
  const cookie = res.headers.get('set-cookie')?.split(';')[0];
  if (!cookie) throw new Error('sem cookie');
  return cookie;
}

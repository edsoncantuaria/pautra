import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError, api } from '../../src/panel/api';
import { createLatest } from '../../src/panel/latest';

afterEach(() => vi.unstubAllGlobals());

describe('leituras do painel', () => {
  it('cada nova leitura cancela a anterior', () => {
    const latest = createLatest();
    const first = latest.next();
    const second = latest.next();
    expect(first.aborted).toBe(true);
    expect(second.aborted).toBe(false);
    latest.cancel();
    expect(second.aborted).toBe(true);
  });

  it('leitura cancelada não vira erro de rede', async () => {
    vi.stubGlobal('fetch', (_url: string, init: RequestInit) => Promise.reject(init.signal?.reason));
    const latest = createLatest();
    const signal = latest.next();
    latest.cancel();
    await expect(api.get('/me', signal)).rejects.toMatchObject({ name: 'AbortError' });
  });

  it('resposta que chega depois do cancelamento é descartada', async () => {
    const latest = createLatest();
    const signal = latest.next();
    vi.stubGlobal('fetch', () => {
      latest.next();
      return Promise.resolve(new Response('{"ok":true}'));
    });
    await expect(api.get('/me', signal)).rejects.toMatchObject({ name: 'AbortError' });
  });

  it('falha de rede é status 0, nunca 401', async () => {
    vi.stubGlobal('fetch', () => Promise.reject(new TypeError('offline')));
    const error = await api.get('/me').catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 0, code: 'network' });
  });
});

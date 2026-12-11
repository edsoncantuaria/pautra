import { generateKeyPairSync } from 'node:crypto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Env } from '../../src/env';
import { createPushGateway, topicOf } from '../../src/server/push/fcm';

const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048, privateKeyEncoding: { type: 'pkcs8', format: 'pem' }, publicKeyEncoding: { type: 'spki', format: 'pem' } });
const env = { FCM_PROJECT_ID: 'p', FCM_CLIENT_EMAIL: 'svc@p.iam.test', FCM_PRIVATE_KEY: privateKey.replaceAll('\n', '\\n'), FCM_API_BASE: 'https://fcm.test', FCM_TOKEN_URL: 'https://oauth.test/token' } as unknown as Env;

afterEach(() => vi.unstubAllGlobals());

describe('FCM', () => {
  it('sem credenciais não há provedor (a rota responde 503 em vez de fingir)', () => {
    expect(createPushGateway({} as Env)).toBeNull();
  });

  it('troca o JWT assinado por token e envia ao tópico da editoria', async () => {
    const calls: { url: string; init: RequestInit }[] = [];
    vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
      calls.push({ url, init });
      return url.endsWith('/token') ? Response.json({ access_token: 't1', expires_in: 3600 }) : Response.json({ name: 'm' });
    });
    const gateway = createPushGateway({ ...env, FCM_CLIENT_EMAIL: 'unico@p.iam.test' }, () => 1_000_000);
    await gateway?.sendToTopic({ topic: topicOf('gazeta', 'cidade'), title: 'Gazeta', body: 'Ponte reabre', data: { article: 'x' } });
    const assertion = new URLSearchParams(String(calls[0]?.init.body)).get('assertion') ?? '';
    expect(assertion.split('.')).toHaveLength(3);
    expect(calls[1]?.url).toBe('https://fcm.test/v1/projects/p/messages:send');
    const sent = JSON.parse(String(calls[1]?.init.body)) as { message: { topic: string } };
    expect(sent.message.topic).toBe('gazeta__cidade');
    expect((calls[1]?.init.headers as Record<string, string>).authorization).toBe('Bearer t1');
  });

  it('erro do provedor vira erro de domínio 502', async () => {
    vi.stubGlobal('fetch', async (url: string) => (url.endsWith('/token') ? Response.json({ access_token: 't', expires_in: 3600 }) : new Response('no', { status: 500 })));
    const gateway = createPushGateway({ ...env, FCM_CLIENT_EMAIL: 'outro@p.iam.test' }, () => 2_000_000);
    await expect(gateway?.sendToTopic({ topic: 'a__b', title: 't', body: 'b', data: {} })).rejects.toMatchObject({ status: 502 });
  });
});

import type { Env } from '../../env';
import { DomainError } from '../errors';

/** Envio de push a um tópico (um por editoria). Cada leitor assina o tópico no app. */
export interface PushGateway {
  sendToTopic(message: { topic: string; title: string; body: string; data: Record<string, string> }): Promise<void>;
}

interface FcmConfig {
  projectId: string;
  clientEmail: string;
  privateKey: string;
  apiBase: string;
  tokenUrl: string;
}

const SCOPE = 'https://www.googleapis.com/auth/firebase.messaging';
const b64url = (data: ArrayBuffer | string): string => {
  const bytes = typeof data === 'string' ? new TextEncoder().encode(data) : new Uint8Array(data);
  return btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
};

async function signJwt(config: FcmConfig, now: number): Promise<string> {
  const pem = config.privateKey.replaceAll('\\n', '\n').replace(/-----[^-]+-----|\s/g, '');
  const key = await crypto.subtle.importKey(
    'pkcs8',
    Uint8Array.from(atob(pem), (c) => c.charCodeAt(0)),
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const iat = Math.floor(now / 1000);
  const claims = { iss: config.clientEmail, scope: SCOPE, aud: config.tokenUrl, iat, exp: iat + 3600 };
  const unsigned = `${b64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }))}.${b64url(JSON.stringify(claims))}`;
  const signature = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(unsigned));
  return `${unsigned}.${b64url(signature)}`;
}

let cachedToken: { value: string; expiresAt: number; owner: string } | null = null;

async function accessToken(config: FcmConfig, now: number): Promise<string> {
  if (cachedToken && cachedToken.owner === config.clientEmail && cachedToken.expiresAt - 60_000 > now) return cachedToken.value;
  const response = await fetch(config.tokenUrl, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: await signJwt(config, now) }),
  });
  if (!response.ok) throw new DomainError('push_auth', 'O provedor de push recusou as credenciais configuradas.', 502);
  const json = (await response.json()) as { access_token: string; expires_in: number };
  cachedToken = { value: json.access_token, expiresAt: now + json.expires_in * 1000, owner: config.clientEmail };
  return json.access_token;
}

export function createPushGateway(env: Env, clock: () => number = Date.now): PushGateway | null {
  if (!env.FCM_PROJECT_ID || !env.FCM_CLIENT_EMAIL || !env.FCM_PRIVATE_KEY) return null;
  const config: FcmConfig = {
    projectId: env.FCM_PROJECT_ID,
    clientEmail: env.FCM_CLIENT_EMAIL,
    privateKey: env.FCM_PRIVATE_KEY,
    apiBase: env.FCM_API_BASE ?? 'https://fcm.googleapis.com',
    tokenUrl: env.FCM_TOKEN_URL ?? 'https://oauth2.googleapis.com/token',
  };
  return {
    async sendToTopic({ topic, title, body, data }) {
      const token = await accessToken(config, clock());
      const response = await fetch(`${config.apiBase}/v1/projects/${config.projectId}/messages:send`, {
        method: 'POST',
        headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
        body: JSON.stringify({ message: { topic, notification: { title, body }, data, android: { priority: 'HIGH' } } }),
      });
      if (!response.ok) throw new DomainError('push_failed', 'O provedor de push não aceitou o envio. Tente de novo em instantes.', 502);
    },
  };
}

export const topicOf = (newsroomSlug: string, categorySlug: string): string => `${newsroomSlug}__${categorySlug}`;

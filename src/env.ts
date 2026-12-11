import type { D1Database, R2Bucket } from '@cloudflare/workers-types';

export type Role = 'owner' | 'editor' | 'reporter';

/** Bindings e variáveis do Worker. Segredos entram por `wrangler secret`, nunca pelo repositório. */
export interface Env {
  DB: D1Database;
  MEDIA: R2Bucket;
  APP_URL: string;
  COOKIE_SECURE?: string;
  SMTP_HOST?: string;
  SMTP_PORT?: string;
  SMTP_SECURE?: 'tls' | 'starttls' | 'none';
  SMTP_USER?: string;
  SMTP_PASS?: string;
  SMTP_FROM?: string;
  FCM_PROJECT_ID?: string;
  FCM_CLIENT_EMAIL?: string;
  FCM_PRIVATE_KEY?: string;
  FCM_API_BASE?: string;
  FCM_TOKEN_URL?: string;
}

export interface SessionUser {
  userId: string;
  email: string;
  name: string;
  role: Role;
  newsroom: { id: string; slug: string; name: string; tagline: string; locale: 'pt-BR' | 'en' | 'es'; cacheTtl: number };
}

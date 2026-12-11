import type { ExecutionContext } from '@cloudflare/workers-types';
import type { Context } from 'hono';
import type { Env, Role, SessionUser } from '../../env';
import type { EdgeCache } from '../cache';
import type { Mailer } from '../mail/mailer';
import type { PushGateway } from '../push/fcm';

/** Dependências externas trocáveis: em produção vêm do ambiente, nos testes são dublês. */
export interface Deps {
  now(): number;
  mailer(env: Env): Mailer | null;
  pushGateway(env: Env): PushGateway | null;
  cache(): EdgeCache | null;
}

export interface Vars {
  deps: Deps;
  session: SessionUser;
  token: string;
}

export type AppEnv = { Bindings: Env; Variables: Vars };
export type Ctx = Context<AppEnv>;

export const ROLE_RANK: Record<Role, number> = { reporter: 1, editor: 2, owner: 3 };

export const clientIp = (c: Ctx): string => c.req.header('cf-connecting-ip') ?? 'local';

export const secureCookies = (c: Ctx): boolean => c.env.COOKIE_SECURE === '1';

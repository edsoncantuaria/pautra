import type { MiddlewareHandler } from 'hono';
import type { ZodTypeAny, z } from 'zod';
import type { Role } from '../../env';
import { fieldErrors } from '../../lib/validation';
import { readSession, tokenFromCookie } from '../auth/session';
import { DomainError, ValidationError, forbidden } from '../errors';
import { type AppEnv, type Ctx, ROLE_RANK } from './context';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/** Defesa contra CSRF além do `SameSite=Lax`: pedidos que mudam dados precisam vir do próprio site. */
export const sameOrigin: MiddlewareHandler<AppEnv> = async (c, next) => {
  if (!SAFE_METHODS.has(c.req.method)) {
    const origin = c.req.header('origin');
    const site = c.req.header('sec-fetch-site');
    const foreign = origin ? new URL(origin).host !== new URL(c.req.url).host : site === 'cross-site';
    if (foreign) throw forbidden('Pedido de outra origem recusado.');
  }
  await next();
};

/** Exige sessão válida e, quando informado, um papel mínimo. */
export function requireRole(minimum: Role = 'reporter'): MiddlewareHandler<AppEnv> {
  return async (c, next) => {
    const token = tokenFromCookie(c.req.header('cookie'));
    const session = token ? await readSession(c.env.DB, token, c.var.deps.now()) : null;
    if (!token || !session) throw new DomainError('unauthenticated', 'Entre na redação para continuar.', 401);
    if (ROLE_RANK[session.role] < ROLE_RANK[minimum]) throw forbidden();
    c.set('session', session);
    c.set('token', token);
    await next();
  };
}

/** Lê o corpo JSON e valida com o esquema; falha vira 400 com a mensagem de cada campo. */
export async function body<S extends ZodTypeAny>(c: Ctx, schema: S): Promise<z.infer<S>> {
  const raw: unknown = await c.req.json().catch(() => null);
  const parsed = schema.safeParse(raw);
  if (!parsed.success) throw new ValidationError(fieldErrors(parsed.error));
  return parsed.data;
}

export function errorBody(error: unknown): { status: number; json: unknown } {
  if (error instanceof ValidationError) {
    return { status: 400, json: { error: { code: error.code, message: error.message, fields: error.fields } } };
  }
  if (error instanceof DomainError) {
    return { status: error.status, json: { error: { code: error.code, message: error.message, field: error.field } } };
  }
  return { status: 500, json: { error: { code: 'internal', message: 'Algo deu errado do nosso lado. Tente de novo.' } } };
}

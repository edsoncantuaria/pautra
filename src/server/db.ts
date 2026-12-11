import type { D1Database, D1PreparedStatement } from '@cloudflare/workers-types';

export type Db = D1Database;

export const newId = (): string => crypto.randomUUID().replaceAll('-', '');

export async function first<T>(stmt: D1PreparedStatement): Promise<T | null> {
  return (await stmt.first<T>()) ?? null;
}

export async function rows<T>(stmt: D1PreparedStatement): Promise<T[]> {
  const result = await stmt.all<T>();
  return result.results;
}

/** Violação de UNIQUE: o chamador troca por uma mensagem de domínio. */
export const isUniqueViolation = (error: unknown): boolean =>
  error instanceof Error && /UNIQUE constraint/i.test(error.message);

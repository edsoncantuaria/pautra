import { readFileSync, readdirSync } from 'node:fs';
import { Miniflare } from 'miniflare';
import type { D1Database, R2Bucket } from '@cloudflare/workers-types';
import type { Env } from '../../src/env';

const DIR = new URL('../../migrations/', import.meta.url);

/** Divide o arquivo SQL em comandos, mantendo os blocos de trigger (BEGIN … END;) inteiros. */
function statements(sql: string): string[] {
  const out: string[] = [];
  let current = '';
  let depth = 0;
  for (const line of sql.split('\n')) {
    if (line.trim().startsWith('--')) continue;
    current += `${line}\n`;
    if (/\bBEGIN\b/i.test(line)) depth += 1;
    if (/^END;/i.test(line.trim())) depth -= 1;
    if (depth === 0 && line.trim().endsWith(';')) {
      out.push(current.trim());
      current = '';
    }
  }
  return out;
}

export interface TestWorld {
  env: Env;
  db: D1Database;
  close: () => Promise<void>;
}

/** D1 e R2 locais em memória (Miniflare) com as migrations reais aplicadas. */
export async function createWorld(overrides: Partial<Env> = {}): Promise<TestWorld> {
  const mf = new Miniflare({
    modules: true,
    script: 'export default { fetch() { return new Response("ok"); } }',
    d1Databases: { DB: crypto.randomUUID() },
    r2Buckets: { MEDIA: crypto.randomUUID() },
  });
  const db = (await mf.getD1Database('DB')) as unknown as D1Database;
  const media = (await mf.getR2Bucket('MEDIA')) as unknown as R2Bucket;
  const files = readdirSync(DIR).filter((f) => f.endsWith('.sql')).sort();
  for (const file of files) {
    for (const statement of statements(readFileSync(new URL(file, DIR), 'utf8'))) await db.prepare(statement).run();
  }
  const env: Env = { DB: db, MEDIA: media, APP_URL: 'http://localhost:4321', ...overrides };
  return { env, db, close: () => mf.dispose() };
}

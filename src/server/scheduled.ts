import type { Env } from '../env';
import { edgeCache } from './runtime';
import { purge } from './cache';
import { publishDue } from './content/publishing';

/** Cron de cada minuto: põe no ar o que estava agendado e limpa o cache das páginas afetadas. */
export async function runScheduled(env: Env, now = Date.now()): Promise<number> {
  const touched = await publishDue(env.DB, now);
  await purge(edgeCache(), new URL(env.APP_URL).origin, touched);
  return touched.length;
}

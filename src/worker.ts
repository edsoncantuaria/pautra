import { handle } from '@astrojs/cloudflare/handler';
import type { SSRManifest } from 'astro';
import { App } from 'astro/app';
import type { Env } from './env';
import { runScheduled } from './server/scheduled';

type HandleArgs = Parameters<typeof handle>;
type WorkerEnv = HandleArgs[3] & Env;

/** Entrada do Worker: as páginas e a API passam pelo Astro; o cron publica as matérias agendadas. */
export function createExports(manifest: SSRManifest) {
  const app = new App(manifest);
  return {
    default: {
      fetch: (request: HandleArgs[2], env: WorkerEnv, ctx: HandleArgs[4]) => handle(manifest, app, request, env, ctx),
      scheduled: (_controller: unknown, env: WorkerEnv, ctx: HandleArgs[4]) => {
        ctx.waitUntil(runScheduled(env));
      },
    },
  };
}

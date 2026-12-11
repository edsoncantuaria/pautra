import type { EdgeCache } from './cache';
import type { Deps } from './api/context';
import { createMailer } from './mail/mailer';
import { createPushGateway } from './push/fcm';

/** `caches.default` só existe no Workers; no `astro dev` em Node a resposta simplesmente não é guardada. */
export const edgeCache = (): EdgeCache | null =>
  (globalThis as { caches?: { default?: EdgeCache } }).caches?.default ?? null;

export const productionDeps: Deps = {
  now: () => Date.now(),
  mailer: createMailer,
  pushGateway: (env) => createPushGateway(env),
  cache: edgeCache,
};

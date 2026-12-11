/// <reference types="astro/client" />
type Runtime = import('@astrojs/cloudflare').Runtime<import('./env').Env>;

declare namespace App {
  interface Locals extends Runtime {
    session: import('./env').SessionUser | null;
  }
}

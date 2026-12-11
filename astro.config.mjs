import cloudflare from '@astrojs/cloudflare';
import react from '@astrojs/react';
import { defineConfig } from 'astro/config';

export default defineConfig({
  output: 'server',
  adapter: cloudflare({
    imageService: 'passthrough',
    workerEntryPoint: { path: 'src/worker.ts' },
    platformProxy: { enabled: true },
  }),
  integrations: [react()],
  security: { checkOrigin: true },
  devToolbar: { enabled: false },
});

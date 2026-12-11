import { rmSync } from 'node:fs';
import { spawnSync } from 'node:child_process';

/** Build e banco local limpos para o e2e e para as capturas: migrations reais e a edição de demonstração. */
const PERSIST = '.wrangler/e2e';
const run = (cmd, args, env = {}) => {
  const result = spawnSync(cmd, args, { stdio: 'inherit', env: { ...process.env, WRANGLER_SEND_METRICS: 'false', ...env } });
  if (result.status !== 0) process.exit(result.status ?? 1);
};

run('npx', ['astro', 'build']);
run('node', ['scripts/tidy-generated.mjs']);
rmSync(PERSIST, { recursive: true, force: true });
run('npx', ['wrangler', 'd1', 'migrations', 'apply', 'tiragem-db', '--local', '--persist-to', PERSIST]);
run('npx', ['tsx', 'scripts/seed-demo.ts'], {
  SEED_PERSIST_TO: `${process.cwd()}/${PERSIST}/v3`,
  SEED_EMAIL: process.env.E2E_EMAIL ?? 'redacao@gazeta.example',
  SEED_PASSWORD: process.env.E2E_PASSWORD ?? 'Gazeta-e2e-2026',
});

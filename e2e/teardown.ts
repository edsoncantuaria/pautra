import { spawnSync } from 'node:child_process';

/** Depois do servidor parar, remove o pacote temporário que o wrangler deixa no projeto. */
export default function teardown(): void {
  spawnSync('node', ['scripts/tidy-generated.mjs']);
}

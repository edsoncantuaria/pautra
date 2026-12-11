// Limpa o que as ferramentas geram dentro do projeto e não é nosso código: o pacote temporário do `wrangler dev`
// (JavaScript empacotado, dezenas de milhares de linhas) e o `any` do tipo auxiliar que o Astro escreve em .astro/content.d.ts.
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';

rmSync('.wrangler/tmp', { recursive: true, force: true });

const generated = '.astro/content.d.ts';
if (existsSync(generated)) {
  const text = readFileSync(generated, 'utf8');
  const fixed = text.replaceAll('(...args: any[])', '(...args: never[])');
  if (fixed !== text) writeFileSync(generated, fixed);
}

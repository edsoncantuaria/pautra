import { escapeHtml } from './markup';
import { fold } from './slug';

/** Texto escapado com `<mark>` nos trechos que combinam com a busca (sem acento e sem diferenciar caixa). */
export function highlight(text: string, query: string): string {
  const terms = (fold(query).match(/[a-z0-9]+/g) ?? []).filter((t) => t.length > 1);
  if (!terms.length) return escapeHtml(text);
  const folded = fold(text);
  if (folded.length !== text.length) return escapeHtml(text); // texto decomposto: os índices não casam
  const ranges: [number, number][] = [];
  for (const term of terms) {
    let at = folded.indexOf(term);
    while (at >= 0) {
      ranges.push([at, at + term.length]);
      at = folded.indexOf(term, at + term.length);
    }
  }
  ranges.sort((a, b) => a[0] - b[0]);
  const merged: [number, number][] = [];
  for (const range of ranges) {
    const last = merged[merged.length - 1];
    if (last && range[0] <= last[1]) last[1] = Math.max(last[1], range[1]);
    else merged.push([...range]);
  }
  let out = '';
  let cursor = 0;
  for (const [from, to] of merged) {
    out += `${escapeHtml(text.slice(cursor, from))}<mark>${escapeHtml(text.slice(from, to))}</mark>`;
    cursor = to;
  }
  return out + escapeHtml(text.slice(cursor));
}

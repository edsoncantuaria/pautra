const WORDS_PER_MINUTE = 200;

/** Palavras do texto, sem contar a marcação (###, >, -, **, *, links). Único cálculo do portal, do painel e do app. */
export function wordsOf(body: string): number {
  const plain = body
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/^(### |> |- )/gm, '')
    .replace(/\*+/g, '');
  return plain.split(/\s+/).filter(Boolean).length;
}

/** Tempo de leitura em minutos: palavras ÷ 200, mínimo 1. */
export function readMinutes(words: number): number {
  return Math.max(1, Math.ceil(words / WORDS_PER_MINUTE));
}

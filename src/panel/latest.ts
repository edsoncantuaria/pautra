/** Só a leitura mais recente vale: cada `next()` cancela a anterior. */
export function createLatest(): { next: () => AbortSignal; cancel: () => void } {
  let current: AbortController | null = null;
  return {
    next() {
      current?.abort();
      current = new AbortController();
      return current.signal;
    },
    cancel() {
      current?.abort();
    },
  };
}

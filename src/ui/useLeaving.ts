import { useEffect, useState } from 'react';
import { reducedMotion } from './usePresence';

export interface Shown<T> {
  item: T;
  key: string;
  leaving: boolean;
}

/** Lista que guarda por um instante o que saiu, para a animação de saída. */
export function useLeaving<T>(items: T[], keyOf: (item: T) => string, exitMs: number): Shown<T>[] {
  const [gone, setGone] = useState<Shown<T>[]>([]);
  const [previous, setPrevious] = useState(items.map((item) => ({ item, key: keyOf(item), leaving: false })));
  const current = items.map((item) => ({ item, key: keyOf(item), leaving: false }));
  const signature = current.map((c) => c.key).join('|');
  if (signature !== previous.map((c) => c.key).join('|')) {
    setPrevious(current);
    setGone(typeof window !== 'undefined' && reducedMotion() ? [] : previous.filter((p) => !current.some((c) => c.key === p.key)).map((p) => ({ ...p, leaving: true })));
  }
  useEffect(() => {
    if (!gone.length) return;
    const timer = setTimeout(() => setGone([]), exitMs);
    return () => clearTimeout(timer);
  }, [gone, exitMs]);
  return [...current, ...gone.filter((g) => !current.some((c) => c.key === g.key))];
}

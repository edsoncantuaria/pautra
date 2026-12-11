/** Montagem da primeira página: o que o editor encaixou nos espaços; sem espelho, as mais novas ocupam a capa. */

export interface FrontItem {
  id: string;
}

export interface Front<T extends FrontItem> {
  lead: T | null;
  highlights: T[];
  columns: T[];
  rest: T[];
}

const SLOT_ORDER = { highlights: ['d1', 'd2'], columns: ['c1', 'c2', 'c3', 'c4'] } as const;

export function composeFront<T extends FrontItem>(slots: Record<string, T>, latest: T[], restLimit = 8): Front<T> {
  const mirrorIsEmpty = Object.keys(slots).length === 0;
  if (mirrorIsEmpty) {
    const [lead = null, h1, h2, ...others] = latest;
    const columns = others.slice(0, 4);
    return {
      lead,
      highlights: [h1, h2].filter((a): a is T => Boolean(a)),
      columns,
      rest: others.slice(4, 4 + restLimit),
    };
  }
  const placed = new Set(Object.values(slots).map((a) => a.id));
  return {
    lead: slots.manchete ?? null,
    highlights: SLOT_ORDER.highlights.map((k) => slots[k]).filter((a): a is T => Boolean(a)),
    columns: SLOT_ORDER.columns.map((k) => slots[k]).filter((a): a is T => Boolean(a)),
    rest: latest.filter((a) => !placed.has(a.id)).slice(0, restLimit),
  };
}

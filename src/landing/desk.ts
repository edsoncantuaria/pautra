/**
 * Regra da bancada da landing: a mesma lógica do produto em miniatura.
 * Publicar encaixa a matéria na capa (manchete primeiro, depois colunas; com a capa cheia, a mais antiga
 * da coluna sai), agendar guarda a matéria até o relógio chegar ao horário, e o feed RSS lista só o que está no ar.
 */

export type Slot = 'manchete' | 'c1' | 'c2';
export type Status = 'pauta' | 'agendada' | 'no-ar';

export interface Story {
  id: string;
  title: string;
  category: string;
  status: Status;
  /** Minutos desde 00:00 em que a matéria agendada vai ao ar. */
  at: number | null;
  /** Minutos desde 00:00 em que entrou no ar. */
  liveAt: number | null;
  slot: Slot | null;
}

export interface Desk {
  /** Relógio da redação, em minutos desde 00:00. */
  clock: number;
  stories: Story[];
}

export const SLOTS: readonly Slot[] = ['manchete', 'c1', 'c2'];
export const SLOT_LABEL: Record<Slot, string> = { manchete: 'Manchete', c1: 'Coluna 1', c2: 'Coluna 2' };
/** Quanto o relógio anda a cada clique em "Avançar". */
export const STEP = 60;
/** Quanto adiante "Agendar" marca o horário da publicação. */
export const SCHEDULE_AHEAD = 60;

const seed = (id: string, title: string, category: string): Story => ({ id, title, category, status: 'pauta', at: null, liveAt: null, slot: null });

export function initialDesk(): Desk {
  return {
    clock: 8 * 60 + 30,
    stories: [
      seed('ponte', 'Ponte do Rio Pardo reabre após 14 meses de obra', 'Cidade'),
      seed('orcamento', 'Câmara aprova orçamento de 2027 com reajuste menor para a saúde', 'Política'),
      seed('sub17', 'Time sub-17 vence o regional e garante vaga na final estadual', 'Esporte'),
      seed('feira', 'Feira de sábado passa a funcionar também na praça nova', 'Cidade'),
    ],
  };
}

export const clockLabel = (minutes: number): string => {
  const m = ((minutes % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
};

const liveStories = (stories: Story[]): Story[] => stories.filter((s) => s.status === 'no-ar');

/** Escolhe o espaço da capa: o primeiro livre; com tudo ocupado, a coluna ocupada há mais tempo. */
export function pickSlot(stories: Story[]): Slot {
  const taken = new Map(liveStories(stories).map((s) => [s.slot, s]));
  const free = SLOTS.find((slot) => !taken.has(slot));
  if (free) return free;
  const columns = (['c1', 'c2'] as const).map((slot) => taken.get(slot) as Story);
  return columns.reduce((a, b) => ((a.liveAt ?? 0) <= (b.liveAt ?? 0) ? a : b)).slot as Slot;
}

function goLive(desk: Desk, id: string, at: number): Desk {
  const target = desk.stories.find((s) => s.id === id);
  if (!target || target.status === 'no-ar') return desk;
  const slot = pickSlot(desk.stories);
  return {
    ...desk,
    stories: desk.stories.map((s) => {
      if (s.id === id) return { ...s, status: 'no-ar', slot, liveAt: at, at: null };
      if (s.status === 'no-ar' && s.slot === slot) return { ...s, slot: null };
      return s;
    }),
  };
}

export const publishNow = (desk: Desk, id: string): Desk => goLive(desk, id, desk.clock);

export function schedule(desk: Desk, id: string): Desk {
  return {
    ...desk,
    stories: desk.stories.map((s) => (s.id === id && s.status === 'pauta' ? { ...s, status: 'agendada', at: desk.clock + SCHEDULE_AHEAD } : s)),
  };
}

export function cancelSchedule(desk: Desk, id: string): Desk {
  return {
    ...desk,
    stories: desk.stories.map((s) => (s.id === id && s.status === 'agendada' ? { ...s, status: 'pauta', at: null } : s)),
  };
}

/** Retira do ar: a matéria volta à pauta e libera o espaço da capa. */
export function takeDown(desk: Desk, id: string): Desk {
  return {
    ...desk,
    stories: desk.stories.map((s) => (s.id === id && s.status === 'no-ar' ? { ...s, status: 'pauta', slot: null, liveAt: null } : s)),
  };
}

/** Avança o relógio e publica, na ordem do horário, tudo o que estava agendado até o novo instante. */
export function advance(desk: Desk, minutes: number = STEP): Desk {
  const clock = desk.clock + minutes;
  const due = desk.stories.filter((s) => s.status === 'agendada' && s.at !== null && s.at <= clock).sort((a, b) => (a.at ?? 0) - (b.at ?? 0));
  return due.reduce((acc, s) => goLive(acc, s.id, s.at ?? clock), { ...desk, clock });
}

export const frontPage = (desk: Desk): Record<Slot, Story | null> =>
  Object.fromEntries(SLOTS.map((slot) => [slot, liveStories(desk.stories).find((s) => s.slot === slot) ?? null])) as Record<Slot, Story | null>;

const escapeXml = (value: string): string => value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Linhas de `<item>` do RSS de exemplo: só matérias no ar, da mais recente para a mais antiga. */
export function rssItems(desk: Desk): string[] {
  return liveStories(desk.stories)
    .sort((a, b) => (b.liveAt ?? 0) - (a.liveAt ?? 0))
    .map((s) => `<item><title>${escapeXml(s.title)}</title><category>${escapeXml(s.category)}</category><pubDate>${clockLabel(s.liveAt ?? 0)}</pubDate></item>`);
}

/** Brasília, sem horário de verão: o dia do jornal (publicadas do dia, limite de push) começa à meia-noite de UTC-3. */
export const NEWSROOM_OFFSET_MS = -3 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

export function startOfNewsDay(now: number): number {
  const local = now + NEWSROOM_OFFSET_MS;
  return local - (((local % DAY_MS) + DAY_MS) % DAY_MS) - NEWSROOM_OFFSET_MS;
}

const LOCALE_TAGS = { 'pt-BR': 'pt-BR', en: 'en-US', es: 'es-ES' } as const;
export type PortalLocale = keyof typeof LOCALE_TAGS;

export function formatDate(ms: number, locale: PortalLocale, withTime = false): string {
  const options: Intl.DateTimeFormatOptions = withTime
    ? { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' }
    : { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'America/Sao_Paulo' };
  return new Intl.DateTimeFormat(LOCALE_TAGS[locale], options).format(ms);
}

export function formatLongDay(ms: number, locale: PortalLocale): string {
  return new Intl.DateTimeFormat(LOCALE_TAGS[locale], {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'America/Sao_Paulo',
  }).format(ms);
}

/** "2026-12-12T07:30" (campo datetime-local, horário de Brasília) → epoch ms. */
export function parseLocalInput(value: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value);
  if (!match) return null;
  const [, y, mo, d, h, mi] = match.map(Number) as [number, number, number, number, number, number];
  return Date.UTC(y, mo - 1, d, h, mi) - NEWSROOM_OFFSET_MS;
}

export function toLocalInput(ms: number): string {
  return new Date(ms + NEWSROOM_OFFSET_MS).toISOString().slice(0, 16);
}

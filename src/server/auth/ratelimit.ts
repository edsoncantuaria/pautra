import { type Db, first } from '../db';

export const LIMITS = {
  login: { max: 8, windowMs: 10 * 60_000 },
  register: { max: 5, windowMs: 60 * 60_000 },
  forgot: { max: 4, windowMs: 60 * 60_000 },
  reset: { max: 6, windowMs: 60 * 60_000 },
  upload: { max: 40, windowMs: 10 * 60_000 },
  device: { max: 30, windowMs: 10 * 60_000 },
} as const;

/** Conta uma tentativa na janela fixa e devolve `false` quando passou do limite. */
export async function allow(db: Db, route: keyof typeof LIMITS, subject: string, now: number): Promise<boolean> {
  const { max, windowMs } = LIMITS[route];
  const row = await first<{ hits: number }>(
    db
      .prepare(
        `INSERT INTO rate_hits (key, window_start, hits) VALUES (?1, ?2, 1)
         ON CONFLICT(key) DO UPDATE SET
           hits = CASE WHEN window_start <= ?2 - ?3 THEN 1 ELSE hits + 1 END,
           window_start = CASE WHEN window_start <= ?2 - ?3 THEN ?2 ELSE window_start END
         RETURNING hits`,
      )
      .bind(`${route}:${subject}`, now, windowMs),
  );
  return (row?.hits ?? 1) <= max;
}

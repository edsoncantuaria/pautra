// Mede linhas lidas (meta.rows_read do D1) antes e depois da otimização, com 20 mil matérias no ar.
// Antes: sem índices, SELECT *, OFFSET e LIKE. Depois: índices, colunas explícitas, cursor e FTS5.
import { readFileSync } from 'node:fs';
import type { D1Database } from '@cloudflare/workers-types';
import { createWorld } from '../test/helpers/db';
import { ARTICLE_COLUMNS, AUTHOR_JOIN } from '../src/server/content/types';

const print = (line: string): void => void process.stdout.write(`${line}\n`);

const TOTAL = 20_000;
const CATEGORIES = 8;
const NEWSROOM = 'n'.repeat(32);
const PAGE = 6;
const DEEP_PAGE = 20;

const world = await createWorld();
const db: D1Database = world.db;

async function seed(): Promise<void> {
  const now = Date.UTC(2026, 11, 1);
  await db.prepare('INSERT INTO newsrooms (id, slug, name, created_at) VALUES (?, ?, ?, ?)').bind(NEWSROOM, 'bench', 'Bench', now).run();
  const categories = Array.from({ length: CATEGORIES }, (_, i) => db.prepare('INSERT INTO categories (id, newsroom_id, slug, name, position) VALUES (?, ?, ?, ?, ?)').bind(`c${i}`.padEnd(32, '0'), NEWSROOM, `cat-${i}`, `Editoria ${i}`, i));
  await db.batch(categories);
  const topics = ['ponte', 'câmara', 'escola', 'hospital', 'feira', 'orçamento', 'time', 'chuva'];
  for (let from = 0; from < TOTAL; from += 500) {
    const batch = [];
    for (let i = from; i < Math.min(TOTAL, from + 500); i += 1) {
      const topic = topics[i % topics.length] ?? 'ponte';
      batch.push(
        db
          .prepare(`INSERT INTO articles (id, newsroom_id, slug, title, dek, body, words, category_id, author_name, status, published_at, created_at, updated_at)
                    VALUES (?, ?, ?, ?, ?, ?, 300, ?, 'Autoria', 'published', ?, ?, ?)`)
          .bind(i.toString(16).padStart(32, '0'), NEWSROOM, `materia-${i}`, `Matéria ${i} sobre ${topic}`, `Resumo ${i} do assunto ${topic} na cidade`, 'texto '.repeat(300), `c${i % CATEGORIES}`.padEnd(32, '0'), now - i * 60_000, now, now),
      );
    }
    await db.batch(batch);
  }
}

const reads = async (sql: string, ...params: unknown[]): Promise<number> => {
  const result = await db.prepare(sql).bind(...params).all();
  return Number((result.meta as { rows_read?: number }).rows_read ?? 0);
};

const category = 'c3'.padEnd(32, '0');
const slug = `materia-${Math.floor(TOTAL / 2)}`;
const FROM = 'FROM articles a LEFT JOIN categories c ON c.id = a.category_id';

async function naive(): Promise<Record<string, number>> {
  const deepOffset = (DEEP_PAGE - 1) * PAGE;
  return {
    'Capa (12 mais recentes)': await reads(`SELECT * ${FROM} WHERE a.newsroom_id = ? AND a.status = 'published' ORDER BY a.published_at DESC LIMIT 12`, NEWSROOM),
    [`Editoria, página ${DEEP_PAGE}`]: await reads(`SELECT * ${FROM} WHERE a.newsroom_id = ? AND a.category_id = ? AND a.status = 'published' ORDER BY a.published_at DESC LIMIT ${PAGE} OFFSET ${deepOffset}`, NEWSROOM, category),
    'Matéria por endereço': await reads(`SELECT * ${FROM} WHERE a.newsroom_id = ? AND a.slug = ? AND a.status = 'published'`, NEWSROOM, slug),
    'Busca "ponte" (1 em 8 combina)': await reads(`SELECT * ${FROM} WHERE a.newsroom_id = ? AND a.status = 'published' AND (a.title LIKE ? OR a.dek LIKE ?) ORDER BY a.published_at DESC LIMIT 30`, NEWSROOM, '%ponte%', '%ponte%'),
    'Busca "4242" (1 combina)': await reads(`SELECT * ${FROM} WHERE a.newsroom_id = ? AND a.status = 'published' AND (a.title LIKE ? OR a.dek LIKE ?) ORDER BY a.published_at DESC LIMIT 30`, NEWSROOM, '%4242%', '%4242%'),
  };
}

async function optimized(): Promise<Record<string, number>> {
  const select = `SELECT ${ARTICLE_COLUMNS} ${FROM} ${AUTHOR_JOIN}`;
  const search = `SELECT ${ARTICLE_COLUMNS} FROM articles_fts f JOIN articles a ON a.rowid = f.rowid LEFT JOIN categories c ON c.id = a.category_id ${AUTHOR_JOIN} WHERE articles_fts MATCH ? AND a.status = 'published' ORDER BY a.published_at DESC, a.id DESC LIMIT 30`;
  const cursorRow = await db.prepare(`SELECT published_at, id FROM articles WHERE newsroom_id = ? AND category_id = ? AND status = 'published' ORDER BY published_at DESC, id DESC LIMIT 1 OFFSET ${(DEEP_PAGE - 1) * PAGE - 1}`).bind(NEWSROOM, category).first<{ published_at: number; id: string }>();
  return {
    'Capa (12 mais recentes)': await reads(`${select} WHERE a.newsroom_id = ?1 AND a.status = 'published' ORDER BY a.published_at DESC, a.id DESC LIMIT 13`, NEWSROOM),
    [`Editoria, página ${DEEP_PAGE}`]: await reads(`${select} WHERE a.newsroom_id = ?1 AND a.category_id = ?2 AND a.status = 'published' AND (a.published_at < ?3 OR (a.published_at = ?3 AND a.id < ?4)) ORDER BY a.published_at DESC, a.id DESC LIMIT ${PAGE + 1}`, NEWSROOM, category, cursorRow?.published_at, cursorRow?.id),
    'Matéria por endereço': await reads(`SELECT ${ARTICLE_COLUMNS}, a.body ${FROM} ${AUTHOR_JOIN} WHERE a.newsroom_id = ? AND a.slug = ? AND a.status = 'published'`, NEWSROOM, slug),
    'Busca "ponte" (1 em 8 combina)': await reads(search, `nid:"${NEWSROOM}" AND "ponte"*`),
    'Busca "4242" (1 combina)': await reads(search, `nid:"${NEWSROOM}" AND "4242"*`),
  };
}

const indexNames = ['articles_slug', 'articles_feed', 'articles_category_feed', 'articles_queue', 'articles_due'];
const migration = readFileSync(new URL('../migrations/0001_init.sql', import.meta.url), 'utf8');
const createIndexes = migration.split('\n').filter((l) => /^CREATE (UNIQUE )?INDEX articles_/.test(l));

await seed();
for (const name of indexNames) await db.prepare(`DROP INDEX ${name}`).run();
const before = await naive();
for (const statement of createIndexes) await db.prepare(statement).run();
const after = await optimized();

print(`D1 local (Miniflare), ${TOTAL} matérias no ar, ${CATEGORIES} editorias. Linhas lidas por consulta (meta.rows_read).\n`);
print('| Consulta | Antes | Depois |\n|---|---:|---:|');
for (const key of Object.keys(before)) print(`| ${key} | ${before[key]} | ${after[key]} |`);
await world.close();

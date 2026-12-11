import { randomBytes } from 'node:crypto';
import { getPlatformProxy } from 'wrangler';
import type { D1Database } from '@cloudflare/workers-types';
import { hashPassword } from '../src/server/auth/crypto';
import { createNewsroom } from '../src/server/auth/service';
import { createArticle } from '../src/server/content/articles';
import { publishArticle, scheduleArticle, setDraftStatus } from '../src/server/content/publishing';
import { newId } from '../src/server/db';
import { slugify } from '../src/lib/slug';
import { ARCHIVE, ARTICLES, PHOTOS, TEAM, fillerBody } from './seed/demo-data';

/**
 * Carrega a edição de demonstração no D1 local (`wrangler d1 ... --local`).
 * SEED_EMAIL e SEED_PASSWORD escolhem a conta da editora; sem eles, a senha é gerada e mostrada uma vez.
 * SEED_PERSIST_TO aponta para a pasta `v3` do estado local do wrangler (usada pelo e2e).
 */
const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

async function main(): Promise<void> {
  const persist = process.env.SEED_PERSIST_TO ? { path: process.env.SEED_PERSIST_TO } : true;
  const proxy = await getPlatformProxy<{ DB: D1Database }>({ configPath: 'wrangler.jsonc', persist });
  const db = proxy.env.DB;
  const now = Date.now();
  const email = (process.env.SEED_EMAIL ?? 'redacao@gazeta.example').toLowerCase();
  const password = process.env.SEED_PASSWORD ?? randomBytes(9).toString('base64url') + '7';

  const users: Record<string, string> = {};
  for (const member of TEAM) {
    const id = newId();
    users[member.key] = id;
    const address = member.key === 'helena' ? email : `${slugify(member.name, 20)}@gazeta.example`;
    const secret = member.key === 'helena' ? password : randomBytes(18).toString('base64url');
    await db
      .prepare('INSERT INTO users (id, email, name, password_hash, created_at) VALUES (?, ?, ?, ?, ?)')
      .bind(id, address, member.name, await hashPassword(secret), now)
      .run();
  }
  const newsroomId = await createNewsroom(db, users.helena as string, 'Gazeta do Vale', now);
  await db
    .prepare('UPDATE newsrooms SET tagline = ? WHERE id = ?')
    .bind('Portal de demonstração · notícias fictícias do vale e da cidade', newsroomId)
    .run();
  for (const member of TEAM.filter((m) => m.role !== 'owner')) {
    await db
      .prepare('INSERT INTO memberships (newsroom_id, user_id, role, created_at) VALUES (?, ?, ?, ?)')
      .bind(newsroomId, users[member.key], member.role, now)
      .run();
  }
  const categories = new Map(
    (await db.prepare('SELECT id, name FROM categories WHERE newsroom_id = ?').bind(newsroomId).all<{ id: string; name: string }>()).results.map((c) => [c.name, c.id]),
  );

  for (const item of ARTICLES) {
    const photo = item.photo ? PHOTOS[item.photo] : undefined;
    const id = await createArticle(
      db,
      newsroomId,
      {
        title: item.title, dek: item.dek, body: item.body ?? fillerBody(item.dek),
        categoryId: categories.get(item.category) ?? null, authorId: users[item.author] ?? null,
        photoKey: item.photo ? `static:demo/${item.photo}.jpg` : null,
        photoAlt: photo?.alt ?? '', photoCaption: photo?.caption ?? '', photoCredit: photo?.credit ?? '',
        focalX: photo?.focalX ?? 50, focalY: photo?.focalY ?? 50,
      },
      now,
    );
    if (item.status === 'live') await publishArticle(db, newsroomId, id, item.slot ?? null, now - (item.offsetMin ?? 30) * MINUTE);
    if (item.status === 'scheduled') await scheduleArticle(db, newsroomId, id, now + (item.offsetMin ?? 60) * MINUTE, now);
    if (item.status === 'review') await setDraftStatus(db, newsroomId, id, 'review', now);
  }

  for (const [index, [title, category, daysAgo]] of ARCHIVE.entries()) {
    const photoKey = `f${1 + ((index * 5) % 13)}` as keyof typeof PHOTOS;
    const photo = PHOTOS[photoKey];
    const id = await createArticle(
      db,
      newsroomId,
      {
        title, dek: 'Matéria de arquivo da edição anterior.', body: fillerBody('Matéria de arquivo da edição anterior.'),
        categoryId: categories.get(category) ?? null, authorId: users[['helena', 'rui', 'tiago', 'carol'][index % 4] as string] ?? null,
        photoKey: `static:demo/${photoKey}.jpg`, photoAlt: photo?.alt ?? '', photoCaption: photo?.caption ?? '', photoCredit: photo?.credit ?? '',
        focalX: 50, focalY: 50,
      },
      now,
    );
    await publishArticle(db, newsroomId, id, null, now - daysAgo * DAY - index * 7 * MINUTE);
  }

  await proxy.dispose();
  process.stdout.write(`Edição de demonstração criada: /j/gazeta-do-vale\nConta da editora: ${email}\n`);
  if (!process.env.SEED_PASSWORD) process.stdout.write(`Senha gerada (mostrada só agora): ${password}\n`);
}

main().catch((error: unknown) => {
  process.stderr.write(`${error instanceof Error ? error.stack : String(error)}\n`);
  process.exit(1);
});

-- Contas, jornais e acesso
CREATE TABLE users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE TABLE newsrooms (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  tagline TEXT NOT NULL DEFAULT '',
  locale TEXT NOT NULL DEFAULT 'pt-BR' CHECK (locale IN ('pt-BR', 'en', 'es')),
  cache_ttl INTEGER NOT NULL DEFAULT 60 CHECK (cache_ttl IN (30, 60, 300)),
  created_at INTEGER NOT NULL
);

CREATE TABLE memberships (
  newsroom_id TEXT NOT NULL REFERENCES newsrooms(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('owner', 'editor', 'reporter')),
  created_at INTEGER NOT NULL,
  PRIMARY KEY (newsroom_id, user_id)
);
CREATE INDEX memberships_user ON memberships (user_id);

CREATE TABLE invites (
  token_hash TEXT PRIMARY KEY,
  newsroom_id TEXT NOT NULL REFERENCES newsrooms(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('editor', 'reporter')),
  expires_at INTEGER NOT NULL,
  accepted_at INTEGER,
  created_at INTEGER NOT NULL
);
CREATE INDEX invites_newsroom ON invites (newsroom_id);

CREATE TABLE sessions (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  newsroom_id TEXT NOT NULL REFERENCES newsrooms(id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX sessions_user ON sessions (user_id);

CREATE TABLE password_resets (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL,
  used_at INTEGER
);

CREATE TABLE rate_hits (
  key TEXT PRIMARY KEY,
  window_start INTEGER NOT NULL,
  hits INTEGER NOT NULL
);

-- Conteúdo
CREATE TABLE categories (
  id TEXT PRIMARY KEY,
  newsroom_id TEXT NOT NULL REFERENCES newsrooms(id) ON DELETE CASCADE,
  slug TEXT NOT NULL,
  name TEXT NOT NULL,
  position INTEGER NOT NULL DEFAULT 0,
  UNIQUE (newsroom_id, slug)
);

CREATE TABLE articles (
  id TEXT PRIMARY KEY,
  newsroom_id TEXT NOT NULL REFERENCES newsrooms(id) ON DELETE CASCADE,
  slug TEXT NOT NULL,
  title TEXT NOT NULL,
  dek TEXT NOT NULL DEFAULT '',
  body TEXT NOT NULL DEFAULT '',
  words INTEGER NOT NULL DEFAULT 0,
  category_id TEXT REFERENCES categories(id) ON DELETE SET NULL,
  author_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  author_name TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'review', 'scheduled', 'published')),
  photo_key TEXT,
  photo_alt TEXT NOT NULL DEFAULT '',
  photo_caption TEXT NOT NULL DEFAULT '',
  photo_credit TEXT NOT NULL DEFAULT '',
  focal_x INTEGER NOT NULL DEFAULT 50 CHECK (focal_x BETWEEN 0 AND 100),
  focal_y INTEGER NOT NULL DEFAULT 50 CHECK (focal_y BETWEEN 0 AND 100),
  scheduled_at INTEGER,
  published_at INTEGER,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
-- endereço da matéria
CREATE UNIQUE INDEX articles_slug ON articles (newsroom_id, slug);
-- capa, últimas e cursor da home
CREATE INDEX articles_feed ON articles (newsroom_id, status, published_at DESC, id DESC);
-- editoria com cursor
CREATE INDEX articles_category_feed ON articles (newsroom_id, category_id, status, published_at DESC, id DESC);
-- fila do painel
CREATE INDEX articles_queue ON articles (newsroom_id, updated_at DESC);
-- publicação agendada: só linhas agendadas entram no índice
CREATE INDEX articles_due ON articles (scheduled_at) WHERE status = 'scheduled';

-- busca de texto (só título e linha fina)
CREATE VIRTUAL TABLE articles_fts USING fts5(
  nid, title, dek,
  content = 'articles', content_rowid = 'rowid',
  tokenize = 'unicode61 remove_diacritics 2'
);
CREATE TRIGGER articles_ai AFTER INSERT ON articles BEGIN
  INSERT INTO articles_fts (rowid, nid, title, dek) VALUES (new.rowid, new.newsroom_id, new.title, new.dek);
END;
CREATE TRIGGER articles_ad AFTER DELETE ON articles BEGIN
  INSERT INTO articles_fts (articles_fts, rowid, nid, title, dek) VALUES ('delete', old.rowid, old.newsroom_id, old.title, old.dek);
END;
CREATE TRIGGER articles_au AFTER UPDATE OF title, dek ON articles BEGIN
  INSERT INTO articles_fts (articles_fts, rowid, nid, title, dek) VALUES ('delete', old.rowid, old.newsroom_id, old.title, old.dek);
  INSERT INTO articles_fts (rowid, nid, title, dek) VALUES (new.rowid, new.newsroom_id, new.title, new.dek);
END;

-- espelho da home: um espaço guarda no máximo uma matéria, uma matéria ocupa no máximo um espaço
CREATE TABLE slots (
  newsroom_id TEXT NOT NULL REFERENCES newsrooms(id) ON DELETE CASCADE,
  slot TEXT NOT NULL CHECK (slot IN ('manchete', 'd1', 'd2', 'c1', 'c2', 'c3', 'c4')),
  article_id TEXT NOT NULL REFERENCES articles(id) ON DELETE CASCADE,
  PRIMARY KEY (newsroom_id, slot),
  UNIQUE (newsroom_id, article_id)
);

-- push
CREATE TABLE push_log (
  id TEXT PRIMARY KEY,
  newsroom_id TEXT NOT NULL REFERENCES newsrooms(id) ON DELETE CASCADE,
  category_id TEXT REFERENCES categories(id) ON DELETE SET NULL,
  category_name TEXT NOT NULL,
  article_id TEXT REFERENCES articles(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  audience INTEGER NOT NULL,
  sent_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  sent_at INTEGER NOT NULL
);
CREATE INDEX push_log_newsroom ON push_log (newsroom_id, sent_at DESC);

-- aparelhos do app que ligaram o aviso de uma editoria
CREATE TABLE subscriptions (
  newsroom_id TEXT NOT NULL REFERENCES newsrooms(id) ON DELETE CASCADE,
  category_id TEXT NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
  token TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (newsroom_id, category_id, token)
);
CREATE INDEX subscriptions_token ON subscriptions (newsroom_id, token);

import Database from 'better-sqlite3';
import { randomUUID } from 'node:crypto';
import { backfillVersions } from './services/versions.js';

export type Db = Database.Database;

const SCHEMA = `
  CREATE TABLE IF NOT EXISTS users (
    id           TEXT PRIMARY KEY,
    email        TEXT NOT NULL UNIQUE COLLATE NOCASE,
    name         TEXT NOT NULL,
    avatar_color TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS documents (
    id           TEXT PRIMARY KEY,
    title        TEXT NOT NULL,
    content_html TEXT NOT NULL DEFAULT '',
    owner_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at   TEXT NOT NULL,
    updated_at   TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_documents_owner ON documents(owner_id, updated_at DESC);

  CREATE TABLE IF NOT EXISTS document_shares (
    document_id TEXT NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
    user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role        TEXT NOT NULL CHECK (role IN ('viewer', 'editor')),
    created_at  TEXT NOT NULL,
    PRIMARY KEY (document_id, user_id)
  );
  CREATE INDEX IF NOT EXISTS idx_shares_user ON document_shares(user_id);

  CREATE TABLE IF NOT EXISTS document_versions (
    id           TEXT PRIMARY KEY,
    document_id  TEXT NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
    title        TEXT NOT NULL,
    content_html TEXT NOT NULL DEFAULT '',
    created_by   TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at   TEXT NOT NULL,
    reason       TEXT NOT NULL CHECK (reason IN ('autosave', 'restore', 'import', 'created'))
  );
  CREATE INDEX IF NOT EXISTS idx_versions_doc ON document_versions(document_id, created_at DESC);
`;

const SEED_USERS = [
  { email: 'alice@ajaia.dev', name: 'Alice Chen', avatar_color: '#6366F1' },
  { email: 'bob@ajaia.dev', name: 'Bob Patel', avatar_color: '#10B981' },
  { email: 'carol@ajaia.dev', name: 'Carol Diaz', avatar_color: '#F59E0B' },
];

const WELCOME_HTML = `
<h1>Welcome to Ajaia Docs 👋</h1>
<p>Ajaia Docs is a <strong>lightweight collaborative editor</strong> for writing, importing and sharing documents with your team. This sample document shows what the editor can do.</p>
<h2>Rich text formatting</h2>
<p>Make words <strong>bold</strong>, <em>italic</em> or <u>underlined</u> — or <strong><em><u>all three at once</u></em></strong>. Use headings to give your document structure.</p>
<h3>Things you can try</h3>
<ul>
  <li>Edit this text — changes <strong>autosave</strong> as you type</li>
  <li>Rename the document by clicking its title</li>
  <li>Import a <code>.txt</code>, <code>.md</code> or <code>.docx</code> file from the dashboard</li>
  <li>Share with a teammate as a <em>viewer</em> or an <em>editor</em></li>
</ul>
<h3>Getting started in three steps</h3>
<ol>
  <li>Create a new document from the dashboard</li>
  <li>Write your content using the formatting toolbar</li>
  <li>Click <strong>Share</strong> and invite Bob or Carol</li>
</ol>
<blockquote><p>“The best way to get started is to quit talking and begin doing.”</p></blockquote>
<hr>
<p style="text-align: center"><em>Happy writing — the Ajaia team</em></p>
`.trim();

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

/**
 * Earlier drafts of the Welcome doc, seeded as version history so reviewers can open
 * "Version history" and preview / restore real-looking revisions straight away.
 * `ago` = how long before seeding the snapshot was taken; the last entry is the current state.
 */
const WELCOME_HISTORY: {
  ago: number;
  author: 'alice' | 'bob';
  reason: 'created' | 'autosave';
  title: string;
  html: string;
}[] = [
  {
    ago: 3 * DAY + 4 * HOUR,
    author: 'alice',
    reason: 'created',
    title: 'Welcome (draft)',
    html: `
<h1>Welcome to Ajaia Docs</h1>
<p>A first draft of our team handbook page. More to come.</p>
<ul>
  <li>Write documents</li>
  <li>Share them with teammates</li>
</ul>`.trim(),
  },
  {
    ago: 2 * DAY + HOUR,
    author: 'bob',
    reason: 'autosave',
    title: 'Welcome to Ajaia Docs',
    html: `
<h1>Welcome to Ajaia Docs</h1>
<p>Ajaia Docs is a <strong>lightweight editor</strong> for writing and sharing documents with your team.</p>
<h2>Rich text formatting</h2>
<p>Make words <strong>bold</strong>, <em>italic</em> or <u>underlined</u>. Use headings to give your document structure.</p>
<ul>
  <li>Write documents — changes autosave as you type</li>
  <li>Share them with teammates as a viewer or an editor</li>
</ul>`.trim(),
  },
  {
    ago: 22 * HOUR,
    author: 'bob',
    reason: 'autosave',
    title: 'Welcome to Ajaia Docs',
    html: `
<h1>Welcome to Ajaia Docs</h1>
<p>Ajaia Docs is a <strong>lightweight collaborative editor</strong> for writing, importing and sharing documents with your team.</p>
<h2>Rich text formatting</h2>
<p>Make words <strong>bold</strong>, <em>italic</em> or <u>underlined</u>. Use headings to give your document structure.</p>
<h3>Getting started in three steps</h3>
<ol>
  <li>Create a new document from the dashboard</li>
  <li>Write your content using the formatting toolbar</li>
  <li>Click <strong>Share</strong> and invite a teammate</li>
</ol>`.trim(),
  },
  { ago: 2 * HOUR, author: 'alice', reason: 'autosave', title: 'Welcome to Ajaia Docs', html: WELCOME_HTML },
];

/** Opens (or creates) the SQLite database, applies the schema and seeds demo data. */
export function openDb(path: string): Db {
  const db = new Database(path);
  db.pragma('foreign_keys = ON');
  if (path !== ':memory:') db.pragma('journal_mode = WAL');
  db.exec(SCHEMA);
  seed(db);
  backfillVersions(db); // documents from databases created before version history existed
  return db;
}

function seed(db: Db): void {
  const { count } = db.prepare('SELECT COUNT(*) AS count FROM users').get() as { count: number };
  if (count > 0) return;

  const insertUser = db.prepare(
    'INSERT INTO users (id, email, name, avatar_color) VALUES (@id, @email, @name, @avatar_color)',
  );
  const insertDoc = db.prepare(
    `INSERT INTO documents (id, title, content_html, owner_id, created_at, updated_at)
     VALUES (@id, @title, @content_html, @owner_id, @now, @now)`,
  );
  const insertShare = db.prepare(
    `INSERT INTO document_shares (document_id, user_id, role, created_at)
     VALUES (@document_id, @user_id, @role, @now)`,
  );

  db.transaction(() => {
    const ids = SEED_USERS.map((u) => {
      const id = randomUUID();
      insertUser.run({ id, ...u });
      return id;
    });
    const [aliceId, bobId] = ids as [string, string];
    const seededAt = Date.now();
    const at = (ago: number) => new Date(seededAt - ago).toISOString();
    const createdAt = at(WELCOME_HISTORY[0]!.ago);
    const docId = randomUUID();
    insertDoc.run({ id: docId, title: 'Welcome to Ajaia Docs', content_html: WELCOME_HTML, owner_id: aliceId, now: createdAt });
    db.prepare('UPDATE documents SET updated_at = ? WHERE id = ?').run(at(WELCOME_HISTORY.at(-1)!.ago), docId);
    insertShare.run({ document_id: docId, user_id: bobId, role: 'editor', now: createdAt });

    const insertVersion = db.prepare(
      `INSERT INTO document_versions (id, document_id, title, content_html, created_by, created_at, reason)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    );
    for (const v of WELCOME_HISTORY) {
      insertVersion.run(randomUUID(), docId, v.title, v.html, v.author === 'alice' ? aliceId : bobId, at(v.ago), v.reason);
    }
  })();
}

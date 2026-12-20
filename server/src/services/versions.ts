import { randomUUID } from 'node:crypto';
import type { Db } from '../db.js';
import { notFound } from '../errors.js';
import type { DocumentRow } from '../types.js';

/**
 * Document version history.
 *
 * Snapshot policy — every snapshot stores the document's *new* state:
 *  - create / import  → one snapshot ('created' / 'import').
 *  - PATCH that changes title or content → coalesced 'autosave' snapshot:
 *      the latest snapshot is updated in place when it is an 'autosave' by the SAME user
 *      made less than COALESCE_WINDOW_MS ago; otherwise a new snapshot is inserted.
 *      Autosave fires every ~800 ms while typing, so without coalescing one paragraph would
 *      create hundreds of versions. The window is anchored on the snapshot's created_at
 *      (not sliding), so a long editing session still yields one version per ~2 minutes.
 *      'created' / 'import' / 'restore' snapshots are never overwritten — they are anchors.
 *  - restore → the document takes the old title + content and a new 'restore' snapshot is added.
 *  - At most MAX_VERSIONS are kept per document; the oldest are pruned.
 */

export const COALESCE_WINDOW_MS = 2 * 60 * 1000;
export const MAX_VERSIONS = 50;

export type VersionReason = 'autosave' | 'restore' | 'import' | 'created';

export interface VersionSummary {
  id: string;
  title: string;
  created_at: string;
  reason: VersionReason;
  author: { id: string; name: string; avatar_color: string };
}

export interface VersionDetail extends VersionSummary {
  document_id: string;
  content_html: string;
}

interface VersionRow {
  id: string;
  document_id: string;
  title: string;
  content_html: string;
  created_by: string;
  created_at: string;
  reason: VersionReason;
  author_name: string;
  author_color: string;
}

// rowid breaks ties between snapshots written in the same millisecond.
const NEWEST_FIRST = 'ORDER BY v.created_at DESC, v.rowid DESC';

const SELECT_VERSION = `
  SELECT v.*, u.name AS author_name, u.avatar_color AS author_color
    FROM document_versions v JOIN users u ON u.id = v.created_by`;

const toSummary = (r: VersionRow): VersionSummary => ({
  id: r.id,
  title: r.title,
  created_at: r.created_at,
  reason: r.reason,
  author: { id: r.created_by, name: r.author_name, avatar_color: r.author_color },
});

/** Inserts a snapshot unconditionally, then enforces the per-document cap. */
export function recordVersion(
  db: Db,
  v: { docId: string; userId: string; title: string; html: string; reason: VersionReason; at?: string },
): void {
  db.prepare(
    `INSERT INTO document_versions (id, document_id, title, content_html, created_by, created_at, reason)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  ).run(randomUUID(), v.docId, v.title, v.html, v.userId, v.at ?? new Date().toISOString(), v.reason);
  pruneVersions(db, v.docId);
}

/** Records the document's current state after an edit, coalescing rapid saves by one user. */
export function snapshotEdit(db: Db, doc: Pick<DocumentRow, 'id' | 'title' | 'content_html'>, userId: string): void {
  const latest = db
    .prepare(
      `SELECT v.id, v.created_by, v.created_at, v.reason FROM document_versions v
        WHERE v.document_id = ? ${NEWEST_FIRST} LIMIT 1`,
    )
    .get(doc.id) as Pick<VersionRow, 'id' | 'created_by' | 'created_at' | 'reason'> | undefined;

  const canCoalesce =
    latest !== undefined &&
    latest.reason === 'autosave' &&
    latest.created_by === userId &&
    Date.now() - new Date(latest.created_at).getTime() < COALESCE_WINDOW_MS;

  if (canCoalesce) {
    db.prepare('UPDATE document_versions SET title = ?, content_html = ? WHERE id = ?').run(
      doc.title,
      doc.content_html,
      latest.id,
    );
  } else {
    recordVersion(db, { docId: doc.id, userId, title: doc.title, html: doc.content_html, reason: 'autosave' });
  }
}

function pruneVersions(db: Db, docId: string): void {
  db.prepare(
    `DELETE FROM document_versions
      WHERE document_id = @docId
        AND id NOT IN (SELECT v.id FROM document_versions v WHERE v.document_id = @docId ${NEWEST_FIRST} LIMIT @max)`,
  ).run({ docId, max: MAX_VERSIONS });
}

/** Newest-first timeline for a document — no content, so it stays light. */
export function listVersions(db: Db, docId: string): VersionSummary[] {
  const rows = db.prepare(`${SELECT_VERSION} WHERE v.document_id = ? ${NEWEST_FIRST}`).all(docId) as VersionRow[];
  return rows.map(toSummary);
}

/** One version with content. 404 unless it belongs to the given document. */
export function getVersion(db: Db, docId: string, versionId: string): VersionDetail {
  const row = db.prepare(`${SELECT_VERSION} WHERE v.id = ? AND v.document_id = ?`).get(versionId, docId) as
    | VersionRow
    | undefined;
  if (!row) throw notFound('Version not found');
  return { ...toSummary(row), document_id: row.document_id, content_html: row.content_html };
}

/**
 * Backfills a 'created' snapshot for documents that have none (databases created before
 * version history existed), so every document always has at least one version.
 */
export function backfillVersions(db: Db): void {
  const rows = db
    .prepare(
      `SELECT d.id, d.title, d.content_html, d.owner_id, d.updated_at FROM documents d
        WHERE NOT EXISTS (SELECT 1 FROM document_versions v WHERE v.document_id = d.id)`,
    )
    .all() as Pick<DocumentRow, 'id' | 'title' | 'content_html' | 'owner_id' | 'updated_at'>[];
  for (const d of rows) {
    recordVersion(db, {
      docId: d.id,
      userId: d.owner_id,
      title: d.title,
      html: d.content_html,
      reason: 'created',
      at: d.updated_at,
    });
  }
}

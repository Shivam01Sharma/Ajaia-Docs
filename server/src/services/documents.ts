import { randomUUID } from 'node:crypto';
import type { Db } from '../db.js';
import { forbidden, notFound } from '../errors.js';
import type { DocumentRow, Role } from '../types.js';
import { getRole } from './access.js';
import { getVersion, recordVersion, snapshotEdit } from './versions.js';

export interface DocumentSummary {
  id: string;
  title: string;
  created_at: string;
  updated_at: string;
  owner: { id: string; name: string };
  role: Role;
}

export interface DocumentDetail extends DocumentSummary {
  content_html: string;
}

interface JoinedRow extends DocumentRow {
  owner_name: string;
  role: Role;
}

const toSummary = (r: JoinedRow): DocumentSummary => ({
  id: r.id,
  title: r.title,
  created_at: r.created_at,
  updated_at: r.updated_at,
  owner: { id: r.owner_id, name: r.owner_name },
  role: r.role,
});

/** Dashboard listing — never includes content, newest first. */
export function listDocuments(db: Db, userId: string) {
  const owned = db
    .prepare(
      `SELECT d.id, d.title, d.created_at, d.updated_at, d.owner_id, u.name AS owner_name, 'owner' AS role
         FROM documents d JOIN users u ON u.id = d.owner_id
        WHERE d.owner_id = ?
        ORDER BY d.updated_at DESC`,
    )
    .all(userId) as JoinedRow[];
  const shared = db
    .prepare(
      `SELECT d.id, d.title, d.created_at, d.updated_at, d.owner_id, u.name AS owner_name, s.role AS role
         FROM document_shares s
         JOIN documents d ON d.id = s.document_id
         JOIN users u ON u.id = d.owner_id
        WHERE s.user_id = ?
        ORDER BY d.updated_at DESC`,
    )
    .all(userId) as JoinedRow[];
  return { owned: owned.map(toSummary), shared: shared.map(toSummary) };
}

/** Loads a document for a user; 404 whenever they lack access (no existence leak). */
export function getDocumentFor(db: Db, docId: string, userId: string): DocumentDetail {
  const role = getRole(db, docId, userId);
  if (!role) throw notFound('Document not found');
  const row = db
    .prepare(
      `SELECT d.*, u.name AS owner_name
         FROM documents d JOIN users u ON u.id = d.owner_id
        WHERE d.id = ?`,
    )
    .get(docId) as Omit<JoinedRow, 'role'>;
  return { ...toSummary({ ...row, role }), content_html: row.content_html };
}

/** Resolves the caller's role and enforces a minimum permission level. */
export function requireRole(db: Db, docId: string, userId: string, need: 'view' | 'edit' | 'own'): Role {
  const role = getRole(db, docId, userId);
  if (!role) throw notFound('Document not found');
  if (need === 'edit' && role === 'viewer') throw forbidden('You have view-only access');
  if (need === 'own' && role !== 'owner') throw forbidden('Only the owner can do that');
  return role;
}

export function createDocument(
  db: Db,
  ownerId: string,
  title: string,
  contentHtml = '',
  reason: 'created' | 'import' = 'created',
): DocumentDetail {
  const id = randomUUID();
  const now = new Date().toISOString();
  db.transaction(() => {
    db.prepare(
      `INSERT INTO documents (id, title, content_html, owner_id, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
    ).run(id, title, contentHtml, ownerId, now, now);
    recordVersion(db, { docId: id, userId: ownerId, title, html: contentHtml, reason, at: now });
  })();
  return getDocumentFor(db, id, ownerId);
}

const loadRow = (db: Db, docId: string) =>
  db.prepare('SELECT * FROM documents WHERE id = ?').get(docId) as DocumentRow;

export function updateDocument(
  db: Db,
  docId: string,
  userId: string,
  changes: { title?: string; content_html?: string },
): DocumentDetail {
  requireRole(db, docId, userId, 'edit');
  db.transaction(() => {
    const before = loadRow(db, docId);
    db.prepare(
      `UPDATE documents
          SET title        = COALESCE(@title, title),
              content_html = COALESCE(@content_html, content_html),
              updated_at   = @now
        WHERE id = @id`,
    ).run({
      id: docId,
      title: changes.title ?? null,
      content_html: changes.content_html ?? null,
      now: new Date().toISOString(),
    });
    const after = loadRow(db, docId);
    // Only real changes become history (a no-op save doesn't add a version).
    if (after.title !== before.title || after.content_html !== before.content_html) snapshotEdit(db, after, userId);
  })();
  return getDocumentFor(db, docId, userId);
}

/** Owner/editor: roll the document back to a version, recorded as a new 'restore' snapshot. */
export function restoreVersion(db: Db, docId: string, versionId: string, userId: string): DocumentDetail {
  requireRole(db, docId, userId, 'edit');
  const version = getVersion(db, docId, versionId);
  const now = new Date().toISOString();
  db.transaction(() => {
    db.prepare('UPDATE documents SET title = ?, content_html = ?, updated_at = ? WHERE id = ?').run(
      version.title,
      version.content_html,
      now,
      docId,
    );
    recordVersion(db, { docId, userId, title: version.title, html: version.content_html, reason: 'restore', at: now });
  })();
  return getDocumentFor(db, docId, userId);
}

export function deleteDocument(db: Db, docId: string, userId: string): void {
  requireRole(db, docId, userId, 'own');
  db.prepare('DELETE FROM documents WHERE id = ?').run(docId);
}

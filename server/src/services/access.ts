import type { Db } from '../db.js';
import type { Role } from '../types.js';

/**
 * The single source of truth for document permissions.
 * Returns the caller's role on a document, or `null` when they have no access
 * (callers should answer 404 in that case so existence is never leaked).
 */
export function getRole(db: Db, docId: string, userId: string): Role | null {
  const row = db
    .prepare(
      `SELECT CASE
                WHEN d.owner_id = @userId THEN 'owner'
                ELSE s.role
              END AS role
         FROM documents d
         LEFT JOIN document_shares s
           ON s.document_id = d.id AND s.user_id = @userId
        WHERE d.id = @docId`,
    )
    .get({ docId, userId }) as { role: Role | null } | undefined;
  return row?.role ?? null;
}

/** Convenience predicate: can this role modify document content/title? */
export const canEdit = (role: Role | null): boolean => role === 'owner' || role === 'editor';

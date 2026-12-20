import { Router } from 'express';
import { z } from 'zod';
import type { Db } from '../db.js';
import { badRequest, notFound } from '../errors.js';
import { requireRole } from '../services/documents.js';
import type { User } from '../types.js';

const ShareRole = z.enum(['viewer', 'editor'], { message: "Role must be 'viewer' or 'editor'" });
const CreateShareBody = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email('Enter a valid email address')),
  role: ShareRole,
});
const UpdateShareBody = z.object({ role: ShareRole });

type Params = { id: string; userId?: string };

/** Mounted at /api/documents/:id/shares */
export function sharesRouter(db: Db): Router {
  const router = Router({ mergeParams: true });

  const listShares = (docId: string) => {
    const owner = db
      .prepare(
        `SELECT u.id, u.name, u.email, u.avatar_color
           FROM documents d JOIN users u ON u.id = d.owner_id WHERE d.id = ?`,
      )
      .get(docId) as User;
    const shares = db
      .prepare(
        `SELECT u.id, u.name, u.email, u.avatar_color, s.role, s.created_at
           FROM document_shares s JOIN users u ON u.id = s.user_id
          WHERE s.document_id = ?
          ORDER BY s.created_at, u.name`,
      )
      .all(docId);
    return { owner, shares };
  };

  router.get('/', (req, res) => {
    const { id } = req.params as Params;
    requireRole(db, id, req.user!.id, 'view');
    res.json(listShares(id));
  });

  router.post('/', (req, res) => {
    const { id } = req.params as Params;
    requireRole(db, id, req.user!.id, 'own');
    const { email, role } = CreateShareBody.parse(req.body);
    const target = db.prepare('SELECT id FROM users WHERE email = ? COLLATE NOCASE').get(email) as
      | { id: string }
      | undefined;
    if (!target) throw notFound('No account with that email');
    if (target.id === req.user!.id) throw badRequest('You already own this document');

    db.prepare(
      `INSERT INTO document_shares (document_id, user_id, role, created_at)
       VALUES (?, ?, ?, ?)
       ON CONFLICT (document_id, user_id) DO UPDATE SET role = excluded.role`,
    ).run(id, target.id, role, new Date().toISOString());
    res.status(201).json(listShares(id));
  });

  router.patch('/:userId', (req, res) => {
    const { id, userId } = req.params as Required<Params>;
    requireRole(db, id, req.user!.id, 'own');
    const { role } = UpdateShareBody.parse(req.body);
    const result = db
      .prepare('UPDATE document_shares SET role = ? WHERE document_id = ? AND user_id = ?')
      .run(role, id, userId);
    if (result.changes === 0) throw notFound('That person does not have access to this document');
    res.json(listShares(id));
  });

  router.delete('/:userId', (req, res) => {
    const { id, userId } = req.params as Required<Params>;
    requireRole(db, id, req.user!.id, 'own');
    db.prepare('DELETE FROM document_shares WHERE document_id = ? AND user_id = ?').run(id, userId);
    res.status(204).end();
  });

  return router;
}

import { Router } from 'express';
import type { Db } from '../db.js';
import { requireRole, restoreVersion } from '../services/documents.js';
import { getVersion, listVersions } from '../services/versions.js';

type Params = { id: string; versionId?: string };

/**
 * Mounted at /api/documents/:id/versions
 * Any role may list and preview versions; restoring needs owner/editor.
 * No access → 404 (via requireRole → getRole), exactly like documents.
 */
export function versionsRouter(db: Db): Router {
  const router = Router({ mergeParams: true });

  router.get('/', (req, res) => {
    const { id } = req.params as Params;
    requireRole(db, id, req.user!.id, 'view');
    res.json({ versions: listVersions(db, id) });
  });

  router.get('/:versionId', (req, res) => {
    const { id, versionId } = req.params as Required<Params>;
    requireRole(db, id, req.user!.id, 'view');
    res.json(getVersion(db, id, versionId));
  });

  router.post('/:versionId/restore', (req, res) => {
    const { id, versionId } = req.params as Required<Params>;
    res.json(restoreVersion(db, id, versionId, req.user!.id));
  });

  return router;
}

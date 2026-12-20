import { Router } from 'express';
import type { Db } from '../db.js';

/** Directory of teammates for the share picker (excludes the caller). */
export function usersRouter(db: Db): Router {
  const router = Router();
  router.get('/', (req, res) => {
    const users = db
      .prepare('SELECT id, name, email, avatar_color FROM users WHERE id != ? ORDER BY name')
      .all(req.user!.id);
    res.json({ users });
  });
  return router;
}

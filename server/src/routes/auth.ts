import { Router } from 'express';
import { z } from 'zod';
import type { Db } from '../db.js';
import { notFound } from '../errors.js';
import { requireUser, SESSION_COOKIE } from '../middleware/auth.js';
import type { User } from '../types.js';

const LoginBody = z.object({ email: z.string().trim().toLowerCase().pipe(z.email('Enter a valid email address')) });

const COOKIE_MAX_AGE = 1000 * 60 * 60 * 24 * 7; // 7 days

export function authRouter(db: Db): Router {
  const router = Router();
  const cookieOptions = () => ({
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: process.env.NODE_ENV === 'production',
    path: '/',
  });

  router.post('/login', (req, res) => {
    const { email } = LoginBody.parse(req.body);
    const user = db
      .prepare('SELECT id, email, name, avatar_color FROM users WHERE email = ? COLLATE NOCASE')
      .get(email) as User | undefined;
    if (!user) throw notFound('No account with that email');
    res.cookie(SESSION_COOKIE, user.id, { ...cookieOptions(), maxAge: COOKIE_MAX_AGE });
    res.json({ user });
  });

  router.post('/logout', (_req, res) => {
    res.clearCookie(SESSION_COOKIE, cookieOptions());
    res.status(204).end();
  });

  router.get('/me', requireUser(db), (req, res) => {
    res.json({ user: req.user });
  });

  return router;
}

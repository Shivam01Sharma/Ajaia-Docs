import type { RequestHandler } from 'express';
import type { Db } from '../db.js';
import { HttpError } from '../errors.js';
import type { User } from '../types.js';

export const SESSION_COOKIE = 'uid';

export function findUserById(db: Db, id: string): User | undefined {
  return db.prepare('SELECT id, email, name, avatar_color FROM users WHERE id = ?').get(id) as User | undefined;
}

/** Mocked auth: resolves the `uid` httpOnly cookie to a seeded user, or 401s. */
export function requireUser(db: Db): RequestHandler {
  return (req, _res, next) => {
    const uid: unknown = req.cookies?.[SESSION_COOKIE];
    const user = typeof uid === 'string' ? findUserById(db, uid) : undefined;
    if (!user) return next(new HttpError(401, 'Please sign in to continue'));
    req.user = user;
    next();
  };
}

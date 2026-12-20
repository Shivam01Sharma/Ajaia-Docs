import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import cookieParser from 'cookie-parser';
import express, { type Express } from 'express';
import type { Db } from './db.js';
import { errorHandler, notFound } from './errors.js';
import { requireUser } from './middleware/auth.js';
import { authRouter } from './routes/auth.js';
import { documentsRouter } from './routes/documents.js';
import { sharesRouter } from './routes/shares.js';
import { usersRouter } from './routes/users.js';
import { versionsRouter } from './routes/versions.js';
import './types.js';

/** client/dist, resolved from this file (src/ or dist/) so it works from any cwd. */
export const CLIENT_DIST = process.env.CLIENT_DIST
  ? path.resolve(process.env.CLIENT_DIST)
  : path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../client/dist');

/** Builds the Express app around a database handle. Does not listen — see index.ts. */
export function createApp(db: Db): Express {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());

  const api = express.Router();
  api.get('/health', (_req, res) => {
    res.json({ ok: true });
  });
  api.use('/auth', authRouter(db));

  // Everything below requires a signed-in user.
  // Scoped to real prefixes so unknown /api routes still 404 (not 401) when signed out.
  api.use(['/users', '/documents'], requireUser(db));
  api.use('/users', usersRouter(db));
  api.use('/documents/:id/shares', sharesRouter(db));
  api.use('/documents/:id/versions', versionsRouter(db));
  api.use('/documents', documentsRouter(db));
  api.use((_req, _res, next) => next(notFound('API route not found')));

  app.use('/api', api);

  // Production: serve the built SPA and fall back to index.html for client-side routes.
  const indexHtml = path.join(CLIENT_DIST, 'index.html');
  if (process.env.NODE_ENV === 'production' && fs.existsSync(indexHtml)) {
    app.use(
      express.static(CLIENT_DIST, {
        index: false,
        setHeaders: (res, file) => {
          // Vite emits content-hashed assets → cache forever; anything else revalidates.
          const hashed = file.includes(`${path.sep}assets${path.sep}`);
          res.setHeader('Cache-Control', hashed ? 'public, max-age=31536000, immutable' : 'no-cache');
        },
      }),
    );
    app.get(/^(?!\/api(\/|$)).*/, (_req, res) => {
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(indexHtml);
    });
  }

  app.use(errorHandler);
  return app;
}

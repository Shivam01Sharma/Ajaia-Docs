import fs from 'node:fs';
import path from 'node:path';
import { createApp } from './app.js';
import { openDb } from './db.js';

const PORT = Number(process.env.PORT) || 4000;
const DATABASE_PATH = process.env.DATABASE_PATH || './data/app.db';

if (DATABASE_PATH !== ':memory:') {
  fs.mkdirSync(path.dirname(path.resolve(DATABASE_PATH)), { recursive: true });
}

const db = openDb(DATABASE_PATH);
const app = createApp(db);

const server = app.listen(PORT, () => {
  const mode = process.env.NODE_ENV === 'production' ? 'production' : 'development';
  console.log(`✓ Ajaia Docs listening on http://localhost:${PORT}  (mode: ${mode}, db: ${path.resolve(DATABASE_PATH)})`);
});

const shutdown = () => {
  server.close(() => {
    db.close();
    process.exit(0);
  });
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

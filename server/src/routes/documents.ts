import { Router } from 'express';
import multer from 'multer';
import { z } from 'zod';
import type { Db } from '../db.js';
import { badRequest } from '../errors.js';
import {
  createDocument,
  deleteDocument,
  getDocumentFor,
  listDocuments,
  updateDocument,
} from '../services/documents.js';
import { importFile, isSupported, UNSUPPORTED_MESSAGE } from '../services/importer.js';
import { sanitize } from '../services/sanitize.js';

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

const Title = z
  .string()
  .trim()
  .min(1, 'Title cannot be empty')
  .max(200, 'Title must be 200 characters or fewer');

const CreateBody = z.object({ title: Title.optional() }).default({});

const PatchBody = z
  .object({
    title: Title.optional(),
    content_html: z.string().optional(),
    /** Alias accepted for convenience (PLAN.md names it `content`). */
    content: z.string().optional(),
  })
  .refine((b) => b.title !== undefined || b.content_html !== undefined || b.content !== undefined, {
    message: 'Nothing to update',
  });

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_UPLOAD_BYTES, files: 1 },
  fileFilter: (_req, file, cb) => {
    if (isSupported(file.originalname)) cb(null, true);
    else cb(badRequest(UNSUPPORTED_MESSAGE));
  },
});

export function documentsRouter(db: Db): Router {
  const router = Router();

  router.get('/', (req, res) => {
    res.json(listDocuments(db, req.user!.id));
  });

  router.post('/', (req, res) => {
    const { title } = CreateBody.parse(req.body ?? {});
    res.status(201).json(createDocument(db, req.user!.id, title ?? 'Untitled document'));
  });

  // Must be registered before "/:id" routes.
  router.post('/import', upload.single('file'), async (req, res) => {
    if (!req.file) throw badRequest('Please choose a file to import (field name "file")');
    const { title, content_html } = await importFile(req.file.originalname, req.file.buffer);
    res.status(201).json(createDocument(db, req.user!.id, title, content_html, 'import'));
  });

  router.get('/:id', (req, res) => {
    res.json(getDocumentFor(db, req.params.id, req.user!.id));
  });

  router.patch('/:id', (req, res) => {
    const body = PatchBody.parse(req.body);
    const html = body.content_html ?? body.content;
    const doc = updateDocument(db, req.params.id, req.user!.id, {
      title: body.title,
      content_html: html === undefined ? undefined : sanitize(html),
    });
    res.json(doc);
  });

  router.delete('/:id', (req, res) => {
    deleteDocument(db, req.params.id, req.user!.id);
    res.status(204).end();
  });

  return router;
}

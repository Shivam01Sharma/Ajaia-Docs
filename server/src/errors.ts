import type { ErrorRequestHandler } from 'express';
import multer from 'multer';
import { ZodError } from 'zod';

/** An error that maps directly to an HTTP status + user-facing message. */
export class HttpError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = 'HttpError';
  }
}

export const badRequest = (msg: string) => new HttpError(400, msg);
export const forbidden = (msg: string) => new HttpError(403, msg);
export const notFound = (msg: string) => new HttpError(404, msg);

const MULTER_MESSAGES: Partial<Record<string, string>> = {
  LIMIT_FILE_SIZE: 'File is too large. Maximum size is 5 MB.',
  LIMIT_UNEXPECTED_FILE: 'Unexpected upload field. Use the "file" field.',
  LIMIT_FILE_COUNT: 'Only one file can be uploaded at a time.',
};

/** Central error handler — every error leaves the API as `{ error: string }`. */
export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof HttpError) {
    res.status(err.status).json({ error: err.message });
    return;
  }
  if (err instanceof ZodError) {
    const first = err.issues[0];
    const field = first?.path.join('.');
    const message = first ? (field ? `${field}: ${first.message}` : first.message) : 'Invalid request';
    res.status(400).json({ error: message });
    return;
  }
  if (err instanceof multer.MulterError) {
    res.status(400).json({ error: MULTER_MESSAGES[err.code] ?? 'Upload failed. Please try again.' });
    return;
  }
  // Malformed JSON body from express.json()
  if (err?.type === 'entity.parse.failed') {
    res.status(400).json({ error: 'Request body is not valid JSON' });
    return;
  }
  if (err?.type === 'entity.too.large') {
    res.status(413).json({ error: 'Request body is too large' });
    return;
  }

  console.error('[unhandled]', err);
  res.status(500).json({ error: 'Something went wrong' });
};

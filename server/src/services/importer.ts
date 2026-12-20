import path from 'node:path';
import mammoth from 'mammoth';
import { marked } from 'marked';
import { badRequest } from '../errors.js';
import { sanitize } from './sanitize.js';

export const SUPPORTED_EXTENSIONS = ['.txt', '.md', '.docx'] as const;
export type SupportedExtension = (typeof SUPPORTED_EXTENSIONS)[number];
export const UNSUPPORTED_MESSAGE = 'Unsupported file type. Supported: .txt, .md, .docx';

export interface ImportResult {
  title: string;
  content_html: string;
}

const escapeHtml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

/** Plain text → paragraphs on blank lines, single newlines → <br>. */
function txtToHtml(text: string): string {
  return text
    .replace(/\r\n?/g, '\n')
    .split(/\n\s*\n/)
    .map((block) => block.trim())
    .filter(Boolean)
    .map((block) => `<p>${escapeHtml(block).replace(/\n/g, '<br>')}</p>`)
    .join('\n');
}

export function getExtension(filename: string): string {
  return path.extname(filename).toLowerCase();
}

export function isSupported(filename: string): boolean {
  return (SUPPORTED_EXTENSIONS as readonly string[]).includes(getExtension(filename));
}

/** Converts an uploaded file into a title + sanitized HTML ready to store. */
export async function importFile(filename: string, buffer: Buffer): Promise<ImportResult> {
  const ext = getExtension(filename);
  if (!isSupported(filename)) throw badRequest(UNSUPPORTED_MESSAGE);
  if (buffer.length === 0) throw badRequest('The uploaded file is empty');

  let html: string;
  switch (ext as SupportedExtension) {
    case '.txt':
      html = txtToHtml(buffer.toString('utf8'));
      break;
    case '.md':
      html = await marked.parse(buffer.toString('utf8'));
      break;
    case '.docx':
      try {
        html = (await mammoth.convertToHtml({ buffer })).value;
      } catch {
        throw badRequest('Could not read this .docx file. Is it a valid Word document?');
      }
      break;
  }

  const base = path.basename(filename, path.extname(filename)).trim();
  return {
    title: (base || 'Imported document').slice(0, 200),
    content_html: sanitize(html),
  };
}

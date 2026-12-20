import type { Express } from 'express';
import { beforeEach, describe, expect, it } from 'vitest';
import { type Agent, ALICE, loginAs, makeApp } from './helpers.js';

describe('File import', () => {
  let app: Express;
  let alice: Agent;
  beforeEach(async () => {
    app = makeApp();
    alice = await loginAs(app, ALICE);
  });

  const upload = (filename: string, content: string | Buffer) =>
    alice.post('/api/documents/import').attach('file', Buffer.from(content), filename);

  it('.txt → new document with one <p> per paragraph and title from the filename', async () => {
    const res = await upload('Meeting notes.txt', 'First paragraph.\n\nSecond line one\nline two\n\n<b>raw</b>');
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ title: 'Meeting notes', role: 'owner' });
    expect(res.body.content_html).toBe(
      '<p>First paragraph.</p>\n<p>Second line one<br />line two</p>\n<p>&lt;b&gt;raw&lt;/b&gt;</p>',
    );

    const list = await alice.get('/api/documents');
    expect(list.body.owned[0]).toMatchObject({ id: res.body.id, title: 'Meeting notes' });
  });

  it('.md → headings and bold convert to <h1> and <strong>', async () => {
    const res = await upload('readme.md', '# Project Plan\n\nThis is **important** work.\n\n- one\n- two\n');
    expect(res.status).toBe(201);
    expect(res.body.title).toBe('readme');
    expect(res.body.content_html).toContain('<h1>Project Plan</h1>');
    expect(res.body.content_html).toContain('<strong>important</strong>');
    expect(res.body.content_html).toMatch(/<ul>\s*<li>one<\/li>/);
  });

  it('.md with embedded HTML is sanitized', async () => {
    const res = await upload('x.md', '# Hi\n\n<script>alert(1)</script>\n');
    expect(res.status).toBe(201);
    expect(res.body.content_html).not.toMatch(/script/i);
  });

  it('rejects unsupported types (.exe) with 400 and a supported-types message', async () => {
    const res = await upload('virus.exe', 'MZ\x90\x00');
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Unsupported file type. Supported: .txt, .md, .docx');
  });

  it('rejects an empty file with 400', async () => {
    const res = await upload('empty.txt', '');
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/empty/i);
  });

  it('rejects a request with no file with 400', async () => {
    const res = await alice.post('/api/documents/import');
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/choose a file/i);
  });

  it('rejects a corrupt .docx with a clear 400', async () => {
    const res = await upload('broken.docx', 'definitely not a zip');
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/docx/i);
  });
});

import type { Express } from 'express';
import { beforeEach, describe, expect, it } from 'vitest';
import { type Agent, ALICE, BOB, createDoc, loginAs, makeApp } from './helpers.js';

describe('Documents — CRUD, validation & sanitization', () => {
  let app: Express;
  let alice: Agent;
  beforeEach(async () => {
    app = makeApp();
    alice = await loginAs(app, ALICE);
  });

  it('creates a document with the default title and lists it under "owned"', async () => {
    const res = await alice.post('/api/documents').send({});
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ title: 'Untitled document', content_html: '', role: 'owner' });

    const list = await alice.get('/api/documents').expect(200);
    expect(list.body.owned.map((d: { id: string }) => d.id)).toContain(res.body.id);
  });

  it('persists a rename and content edit (GET after PATCH returns the new values)', async () => {
    const id = await createDoc(alice);
    await alice
      .patch(`/api/documents/${id}`)
      .send({ title: '  Q3 Roadmap  ', content: '<h2>Goals</h2><p>Ship <strong>v1</strong></p>' })
      .expect(200);

    const doc = await alice.get(`/api/documents/${id}`).expect(200);
    expect(doc.body.title).toBe('Q3 Roadmap'); // trimmed
    expect(doc.body.content_html).toBe('<h2>Goals</h2><p>Ship <strong>v1</strong></p>');
  });

  it.each([
    ['empty', ''],
    ['whitespace-only', '    '],
  ])('rejects an %s title with 400', async (_label, title) => {
    const id = await createDoc(alice, 'Keep me');
    const res = await alice.patch(`/api/documents/${id}`).send({ title });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/title/i);

    const doc = await alice.get(`/api/documents/${id}`);
    expect(doc.body.title).toBe('Keep me'); // unchanged
  });

  it('rejects a title longer than 200 characters with 400 (200 is fine)', async () => {
    const id = await createDoc(alice);
    await alice.patch(`/api/documents/${id}`).send({ title: 'x'.repeat(201) }).expect(400);
    await alice.patch(`/api/documents/${id}`).send({ title: 'x'.repeat(200) }).expect(200);
  });

  it('rejects an empty PATCH body with 400', async () => {
    const id = await createDoc(alice);
    await alice.patch(`/api/documents/${id}`).send({}).expect(400);
  });

  it('strips <script> and event-handler attributes but keeps editor formatting', async () => {
    const id = await createDoc(alice);
    const dirty =
      '<h2 onclick="steal()">Title</h2>' +
      '<script>alert("xss")</script>' +
      '<p>Hello <strong>world</strong><img src=x onerror="alert(1)"></p>' +
      '<ul><li>One</li></ul>' +
      '<a href="javascript:alert(1)">bad link</a>';
    await alice.patch(`/api/documents/${id}`).send({ content: dirty }).expect(200);

    const { content_html: html } = (await alice.get(`/api/documents/${id}`)).body;
    expect(html).not.toMatch(/<script|alert\("xss"\)|onclick|onerror|<img|javascript:/i);
    expect(html).toContain('<h2>Title</h2>');
    expect(html).toContain('<strong>world</strong>');
    expect(html).toContain('<ul><li>One</li></ul>');
  });

  it('lets the owner delete a document; a non-owner gets 403', async () => {
    const id = await createDoc(alice);
    const bob = await loginAs(app, BOB);
    // Give Bob editor access — even editors must not be able to delete.
    await alice.post(`/api/documents/${id}/shares`).send({ email: BOB, role: 'editor' }).expect(201);

    const denied = await bob.delete(`/api/documents/${id}`);
    expect(denied.status).toBe(403);
    await alice.get(`/api/documents/${id}`).expect(200); // still there

    await alice.delete(`/api/documents/${id}`).expect(204);
    await alice.get(`/api/documents/${id}`).expect(404);
    await bob.get(`/api/documents/${id}`).expect(404); // shares cascade away
  });
});

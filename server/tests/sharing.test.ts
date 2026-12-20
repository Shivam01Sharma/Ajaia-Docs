import type { Express } from 'express';
import { beforeEach, describe, expect, it } from 'vitest';
import { type Agent, ALICE, BOB, CAROL, createDoc, loginAs, makeApp, userIdOf } from './helpers.js';

type Summary = { id: string; role: string; owner: { name: string } };

describe('Sharing & permissions', () => {
  let app: Express;
  let alice: Agent; // owner
  let bob: Agent; // recipient
  let carol: Agent; // outsider
  let docId: string;

  beforeEach(async () => {
    app = makeApp();
    [alice, bob, carol] = await Promise.all([loginAs(app, ALICE), loginAs(app, BOB), loginAs(app, CAROL)]);
    docId = await createDoc(alice, 'Board memo');
  });

  const share = (email: string, role: 'viewer' | 'editor', as: Agent = alice) =>
    as.post(`/api/documents/${docId}/shares`).send({ email, role });

  it('returns 404 (not 403) to a user the document is not shared with — no existence leak', async () => {
    const res = await carol.get(`/api/documents/${docId}`);
    expect(res.status).toBe(404);
    await carol.patch(`/api/documents/${docId}`).send({ title: 'pwned' }).expect(404);
    await carol.get(`/api/documents/${docId}/shares`).expect(404);
  });

  it('shared doc appears in the recipient\'s "shared" list (not "owned") with role + owner name', async () => {
    await share(BOB, 'viewer').expect(201);

    const { body } = await bob.get('/api/documents').expect(200);
    const sharedDoc = (body.shared as Summary[]).find((d) => d.id === docId);
    expect(sharedDoc).toMatchObject({ role: 'viewer', owner: { name: 'Alice Chen' } });
    expect((body.owned as Summary[]).some((d) => d.id === docId)).toBe(false);

    const doc = await bob.get(`/api/documents/${docId}`).expect(200);
    expect(doc.body.role).toBe('viewer');
  });

  it('full lifecycle: viewer is read-only → upgraded to editor can edit → removed loses access', async () => {
    // 1. Viewer cannot edit.
    await share(BOB, 'viewer').expect(201);
    const denied = await bob.patch(`/api/documents/${docId}`).send({ content: '<p>Bob was here</p>' });
    expect(denied.status).toBe(403);
    expect(denied.body.error).toMatch(/view-only/i);

    // 2. Re-sharing upserts the role — Bob becomes an editor.
    const upgraded = await share(BOB, 'editor').expect(201);
    expect(upgraded.body.shares).toHaveLength(1);
    expect(upgraded.body.shares[0]).toMatchObject({ email: BOB, role: 'editor' });

    await bob.patch(`/api/documents/${docId}`).send({ content: '<p>Bob was here</p>' }).expect(200);
    const asAlice = await alice.get(`/api/documents/${docId}`);
    expect(asAlice.body.content_html).toBe('<p>Bob was here</p>');

    // 3. Owner revokes access.
    const bobId = await userIdOf(alice, BOB);
    await alice.delete(`/api/documents/${docId}/shares/${bobId}`).expect(204);
    await bob.get(`/api/documents/${docId}`).expect(404);
    const list = await bob.get('/api/documents');
    expect((list.body.shared as Summary[]).some((d) => d.id === docId)).toBe(false);
  });

  it('owner can change a role via PATCH /shares/:userId', async () => {
    await share(BOB, 'editor').expect(201);
    const bobId = await userIdOf(alice, BOB);
    await alice.patch(`/api/documents/${docId}/shares/${bobId}`).send({ role: 'viewer' }).expect(200);
    await bob.patch(`/api/documents/${docId}`).send({ title: 'nope' }).expect(403);
  });

  it('a non-owner (even an editor) cannot share or unshare — 403', async () => {
    await share(BOB, 'editor').expect(201);
    const res = await share(CAROL, 'viewer', bob);
    expect(res.status).toBe(403);
    expect(res.body.error).toMatch(/owner/i);

    const bobId = await userIdOf(alice, BOB);
    await bob.delete(`/api/documents/${docId}/shares/${bobId}`).expect(403);
  });

  it('cannot share a document with yourself — 400', async () => {
    const res = await share(ALICE, 'editor');
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/already own/i);
  });

  it('cannot share with an unknown email — 404', async () => {
    const res = await share('nobody@ajaia.dev', 'viewer');
    expect(res.status).toBe(404);
    expect(res.body.error).toMatch(/no account/i);
  });

  it('rejects an invalid role — 400', async () => {
    await alice.post(`/api/documents/${docId}/shares`).send({ email: BOB, role: 'admin' }).expect(400);
  });
});

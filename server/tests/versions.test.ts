import type { Express } from 'express';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { COALESCE_WINDOW_MS, MAX_VERSIONS } from '../src/services/versions.js';
import { type Agent, ALICE, BOB, CAROL, createDoc, loginAs, makeApp } from './helpers.js';

type Version = {
  id: string;
  title: string;
  created_at: string;
  reason: string;
  author: { id: string; name: string; avatar_color: string };
};

describe('Version history — snapshots, coalescing, preview & restore', () => {
  let app: Express;
  let alice: Agent; // owner
  let bob: Agent; // editor
  let carol: Agent; // viewer (or outsider when not shared)
  let docId: string;

  beforeEach(async () => {
    app = makeApp();
    [alice, bob, carol] = await Promise.all([loginAs(app, ALICE), loginAs(app, BOB), loginAs(app, CAROL)]);
    docId = await createDoc(alice, 'Launch plan');
    await alice.post(`/api/documents/${docId}/shares`).send({ email: BOB, role: 'editor' }).expect(201);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  const versions = async (as: Agent = alice, id = docId): Promise<Version[]> =>
    (await as.get(`/api/documents/${id}/versions`).expect(200)).body.versions;
  const edit = (as: Agent, content: string) => as.patch(`/api/documents/${docId}`).send({ content }).expect(200);
  const shareWithCarolAsViewer = () =>
    alice.post(`/api/documents/${docId}/shares`).send({ email: CAROL, role: 'viewer' }).expect(201);

  it('creates a "created" snapshot when a document is created', async () => {
    const list = await versions();
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ reason: 'created', title: 'Launch plan', author: { name: 'Alice Chen' } });
    expect(list[0]).not.toHaveProperty('content_html'); // list stays light
  });

  it('creates an "import" snapshot when a file is imported', async () => {
    const res = await alice
      .post('/api/documents/import')
      .attach('file', Buffer.from('# Notes\n\nHello'), 'notes.md')
      .expect(201);
    const list = await versions(alice, res.body.id);
    expect(list.map((v) => v.reason)).toEqual(['import']);
  });

  it('coalesces rapid edits by the same user into ONE new version holding the latest state', async () => {
    await edit(alice, '<p>Draft one</p>');
    await edit(alice, '<p>Draft two</p>');
    await edit(alice, '<p>Draft three</p>');

    const list = await versions();
    expect(list.map((v) => v.reason)).toEqual(['autosave', 'created']);
    const latest = await alice.get(`/api/documents/${docId}/versions/${list[0]!.id}`).expect(200);
    expect(latest.body.content_html).toBe('<p>Draft three</p>');
  });

  it('does not record a version for a save that changes nothing', async () => {
    await edit(alice, '<p>Same</p>');
    await edit(alice, '<p>Same</p>');
    expect(await versions()).toHaveLength(2);
  });

  it('starts a new version once the coalescing window has passed', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    await edit(alice, '<p>Morning</p>');
    vi.setSystemTime(Date.now() + COALESCE_WINDOW_MS + 1000);
    await edit(alice, '<p>Afternoon</p>');
    expect((await versions()).map((v) => v.reason)).toEqual(['autosave', 'autosave', 'created']);
  });

  it('an edit by a different user creates a new version, listed newest-first with its author', async () => {
    await edit(alice, '<p>Alice wrote this</p>');
    await edit(bob, '<p>Bob changed it</p>');

    const list = await versions();
    expect(list).toHaveLength(3);
    expect(list.map((v) => v.author.name)).toEqual(['Bob Patel', 'Alice Chen', 'Alice Chen']);
    expect(list[0]!.author).toMatchObject({ avatar_color: expect.stringMatching(/^#/) });
    const times = list.map((v) => v.created_at);
    expect([...times].sort().reverse()).toEqual(times);
  });

  it('viewer can list and read versions but cannot restore (403)', async () => {
    await shareWithCarolAsViewer();
    const [latest] = await versions(carol);
    const one = await carol.get(`/api/documents/${docId}/versions/${latest!.id}`).expect(200);
    expect(one.body).toMatchObject({ id: latest!.id, document_id: docId, content_html: '' });

    const res = await carol.post(`/api/documents/${docId}/versions/${latest!.id}/restore`);
    expect(res.status).toBe(403);
    expect(res.body.error).toMatch(/view-only/i);
  });

  it('outsider gets 404 for list, read and restore — no existence leak', async () => {
    const [v] = await versions();
    await carol.get(`/api/documents/${docId}/versions`).expect(404);
    await carol.get(`/api/documents/${docId}/versions/${v!.id}`).expect(404);
    await carol.post(`/api/documents/${docId}/versions/${v!.id}/restore`).expect(404);
  });

  it('restore brings back old title + content and adds a "restore" version', async () => {
    await alice.patch(`/api/documents/${docId}`).send({ title: 'v1', content: '<p>First</p>' }).expect(200);
    const [first] = await versions();
    await edit(bob, '<p>Second</p>');

    const res = await bob.post(`/api/documents/${docId}/versions/${first!.id}/restore`).expect(200);
    expect(res.body).toMatchObject({ title: 'v1', content_html: '<p>First</p>', role: 'editor' });

    const doc = await alice.get(`/api/documents/${docId}`).expect(200);
    expect(doc.body.content_html).toBe('<p>First</p>');
    const list = await versions();
    expect(list[0]).toMatchObject({ reason: 'restore', title: 'v1', author: { name: 'Bob Patel' } });
    expect(list).toHaveLength(4); // created, alice, bob, restore
  });

  it('an edit right after a restore never overwrites the restore point', async () => {
    const [created] = await versions();
    await alice.post(`/api/documents/${docId}/versions/${created!.id}/restore`).expect(200);
    await edit(alice, '<p>After restore</p>');
    expect((await versions()).map((v) => v.reason)).toEqual(['autosave', 'restore', 'created']);
  });

  it('a version id from another document is 404 for read and restore', async () => {
    const otherId = await createDoc(alice, 'Other doc');
    const [foreign] = await versions(alice, otherId);
    await alice.get(`/api/documents/${docId}/versions/${foreign!.id}`).expect(404);
    await alice.post(`/api/documents/${docId}/versions/${foreign!.id}/restore`).expect(404);
    await alice.get(`/api/documents/${docId}/versions/not-a-real-id`).expect(404);
  });

  it(`keeps at most ${MAX_VERSIONS} versions per document, pruning the oldest`, async () => {
    // Alternating authors defeats coalescing, so every save is a new version.
    for (let i = 1; i <= MAX_VERSIONS + 5; i++) await edit(i % 2 ? bob : alice, `<p>Edit ${i}</p>`);
    const list = await versions();
    expect(list).toHaveLength(MAX_VERSIONS);
    expect(list.some((v) => v.reason === 'created')).toBe(false); // oldest pruned
    const newest = await alice.get(`/api/documents/${docId}/versions/${list[0]!.id}`).expect(200);
    expect(newest.body.content_html).toBe(`<p>Edit ${MAX_VERSIONS + 5}</p>`);
  });

  it('deleting a document removes its versions (cascade)', async () => {
    const [v] = await versions();
    await alice.delete(`/api/documents/${docId}`).expect(204);
    await alice.get(`/api/documents/${docId}/versions/${v!.id}`).expect(404);
  });

  it('seeds realistic history on the Welcome doc by Alice and Bob', async () => {
    const list = (await alice.get('/api/documents').expect(200)).body.owned as { id: string; title: string }[];
    const welcome = list.find((d) => d.title === 'Welcome to Ajaia Docs')!;
    const history = await versions(alice, welcome.id);
    expect(history.length).toBeGreaterThanOrEqual(3);
    expect(new Set(history.map((v) => v.author.name))).toEqual(new Set(['Alice Chen', 'Bob Patel']));
    expect(history.at(-1)!.reason).toBe('created');
    expect(new Date(history.at(-1)!.created_at).getTime()).toBeLessThan(Date.now() - 86_400_000);
  });
});

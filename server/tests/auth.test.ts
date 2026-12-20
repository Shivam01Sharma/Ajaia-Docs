import type { Express } from 'express';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { ALICE, loginAs, makeApp } from './helpers.js';

describe('Auth (mocked cookie session)', () => {
  let app: Express;
  beforeEach(() => {
    app = makeApp();
  });

  it('rejects unauthenticated access to documents with 401', async () => {
    const res = await request(app).get('/api/documents');
    expect(res.status).toBe(401);
    expect(res.body).toEqual({ error: expect.any(String) });
  });

  it('rejects a forged / unknown session cookie with 401', async () => {
    const res = await request(app).get('/api/auth/me').set('Cookie', 'uid=not-a-real-user');
    expect(res.status).toBe(401);
  });

  it('returns 404 when logging in with an unknown email', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: 'mallory@evil.dev' });
    expect(res.status).toBe(404);
    expect(res.body.error).toMatch(/no account/i);
  });

  it('returns 400 for a malformed email', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: 'not-an-email' });
    expect(res.status).toBe(400);
  });

  it('logs in a seeded user (case-insensitive) and /me returns them', async () => {
    const agent = request.agent(app);
    const login = await agent.post('/api/auth/login').send({ email: '  ALICE@Ajaia.dev ' });
    expect(login.status).toBe(200);
    expect(login.headers['set-cookie']?.[0]).toMatch(/uid=.+HttpOnly/i);

    const me = await agent.get('/api/auth/me');
    expect(me.status).toBe(200);
    expect(me.body.user).toMatchObject({ email: ALICE, name: 'Alice Chen' });
  });

  it('logout clears the session so later requests are 401', async () => {
    const agent = await loginAs(app, ALICE);
    await agent.get('/api/auth/me').expect(200);

    await agent.post('/api/auth/logout').expect(204);

    await agent.get('/api/auth/me').expect(401);
    await agent.get('/api/documents').expect(401);
  });
});

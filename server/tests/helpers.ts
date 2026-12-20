import type { Express } from 'express';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { openDb } from '../src/db.js';

/** Seeded demo accounts (see src/db.ts). */
export const ALICE = 'alice@ajaia.dev';
export const BOB = 'bob@ajaia.dev';
export const CAROL = 'carol@ajaia.dev';

export type Agent = ReturnType<typeof request.agent>;

/** A brand-new app backed by its own in-memory SQLite DB — every test is isolated. */
export function makeApp(): Express {
  return createApp(openDb(':memory:'));
}

/** Signs in as a seeded user and returns a cookie-keeping agent for that user. */
export async function loginAs(app: Express, email: string): Promise<Agent> {
  const agent = request.agent(app);
  await agent.post('/api/auth/login').send({ email }).expect(200);
  return agent;
}

/** Creates a document as the given user and returns its id. */
export async function createDoc(agent: Agent, title?: string): Promise<string> {
  const res = await agent.post('/api/documents').send(title ? { title } : {}).expect(201);
  return res.body.id as string;
}

/** Looks up a seeded user's id via the directory endpoint. */
export async function userIdOf(agent: Agent, email: string): Promise<string> {
  const res = await agent.get('/api/users').expect(200);
  const user = (res.body.users as { id: string; email: string }[]).find((u) => u.email === email);
  if (!user) throw new Error(`No seeded user ${email}`);
  return user.id;
}

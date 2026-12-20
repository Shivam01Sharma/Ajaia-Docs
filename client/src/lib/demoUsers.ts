/**
 * Seeded demo accounts (mirrors server/src/db.ts). The user directory endpoint
 * requires a session, so the login screen lists them statically.
 */
export const DEMO_USERS = [
  { email: 'alice@ajaia.dev', name: 'Alice Chen', avatar_color: '#6366F1', title: 'Product Manager' },
  { email: 'bob@ajaia.dev', name: 'Bob Patel', avatar_color: '#10B981', title: 'Engineer' },
  { email: 'carol@ajaia.dev', name: 'Carol Diaz', avatar_color: '#F59E0B', title: 'Designer' },
] as const;

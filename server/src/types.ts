/** Shared domain types for the Ajaia Docs API. */

export type Role = 'owner' | 'editor' | 'viewer';
export type ShareRole = Exclude<Role, 'owner'>;

export interface User {
  id: string;
  email: string;
  name: string;
  avatar_color: string;
}

export interface DocumentRow {
  id: string;
  title: string;
  content_html: string;
  owner_id: string;
  created_at: string;
  updated_at: string;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      /** Populated by `requireUser` middleware. */
      user?: User;
    }
  }
}

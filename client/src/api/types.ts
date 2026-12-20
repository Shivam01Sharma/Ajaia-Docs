/** Types mirroring the server's API responses (see server/src/routes/*). */

export type Role = 'owner' | 'editor' | 'viewer';
export type ShareRole = Exclude<Role, 'owner'>;

export interface User {
  id: string;
  email: string;
  name: string;
  avatar_color: string;
}

export interface DocumentSummary {
  id: string;
  title: string;
  created_at: string;
  updated_at: string;
  owner: { id: string; name: string };
  /** The signed-in user's role on this document. */
  role: Role;
}

export interface DocumentDetail extends DocumentSummary {
  content_html: string;
}

export interface DocumentList {
  owned: DocumentSummary[];
  shared: DocumentSummary[];
}

export interface DocumentPatch {
  title?: string;
  content_html?: string;
}

export interface Share extends User {
  role: ShareRole;
  created_at: string;
}

export interface ShareList {
  owner: User;
  shares: Share[];
}

export type VersionReason = 'autosave' | 'restore' | 'import' | 'created';

/** One entry of a document's version timeline (no content). */
export interface DocumentVersion {
  id: string;
  title: string;
  created_at: string;
  reason: VersionReason;
  author: { id: string; name: string; avatar_color: string };
}

export interface DocumentVersionDetail extends DocumentVersion {
  document_id: string;
  content_html: string;
}

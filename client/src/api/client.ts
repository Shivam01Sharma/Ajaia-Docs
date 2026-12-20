import type {
  DocumentDetail,
  DocumentList,
  DocumentPatch,
  DocumentVersion,
  DocumentVersionDetail,
  ShareList,
  ShareRole,
  User,
} from './types';

/** An API failure carrying the HTTP status and the server's `{ error }` message. */
export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

/** Human-readable message for any thrown value. */
export function errorMessage(err: unknown, fallback = 'Something went wrong'): string {
  if (err instanceof Error && err.message) return err.message;
  return fallback;
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (typeof init.body === 'string') headers.set('Content-Type', 'application/json');

  let res: Response;
  try {
    res = await fetch(`/api${path}`, { ...init, headers, credentials: 'include' });
  } catch {
    throw new ApiError(0, 'Cannot reach the server. Check your connection and try again.');
  }

  if (res.status === 204) return undefined as T;
  const data: unknown = await res.json().catch(() => null);
  if (!res.ok) {
    const message =
      data && typeof data === 'object' && 'error' in data && typeof data.error === 'string'
        ? data.error
        : `Request failed (${res.status})`;
    throw new ApiError(res.status, message);
  }
  return data as T;
}

const json = (method: string, body?: unknown): RequestInit => ({
  method,
  body: body === undefined ? undefined : JSON.stringify(body),
});

export const api = {
  // Auth
  login: (email: string) => request<{ user: User }>('/auth/login', json('POST', { email })),
  logout: () => request<void>('/auth/logout', json('POST')),
  me: () => request<{ user: User }>('/auth/me'),

  // Directory
  listUsers: () => request<{ users: User[] }>('/users'),

  // Documents
  listDocuments: () => request<DocumentList>('/documents'),
  createDocument: (title?: string) =>
    request<DocumentDetail>('/documents', json('POST', title ? { title } : {})),
  getDocument: (id: string) => request<DocumentDetail>(`/documents/${encodeURIComponent(id)}`),
  updateDocument: (id: string, patch: DocumentPatch) =>
    request<DocumentDetail>(`/documents/${encodeURIComponent(id)}`, json('PATCH', patch)),
  deleteDocument: (id: string) =>
    request<void>(`/documents/${encodeURIComponent(id)}`, json('DELETE')),
  importFile: (file: File) => {
    const form = new FormData();
    form.append('file', file);
    return request<DocumentDetail>('/documents/import', { method: 'POST', body: form });
  },

  // Sharing
  getShares: (docId: string) =>
    request<ShareList>(`/documents/${encodeURIComponent(docId)}/shares`),
  addShare: (docId: string, email: string, role: ShareRole) =>
    request<ShareList>(
      `/documents/${encodeURIComponent(docId)}/shares`,
      json('POST', { email, role }),
    ),
  updateShare: (docId: string, userId: string, role: ShareRole) =>
    request<ShareList>(
      `/documents/${encodeURIComponent(docId)}/shares/${encodeURIComponent(userId)}`,
      json('PATCH', { role }),
    ),
  removeShare: (docId: string, userId: string) =>
    request<void>(
      `/documents/${encodeURIComponent(docId)}/shares/${encodeURIComponent(userId)}`,
      json('DELETE'),
    ),

  // Version history
  listVersions: (docId: string) =>
    request<{ versions: DocumentVersion[] }>(`/documents/${encodeURIComponent(docId)}/versions`),
  getVersion: (docId: string, versionId: string) =>
    request<DocumentVersionDetail>(
      `/documents/${encodeURIComponent(docId)}/versions/${encodeURIComponent(versionId)}`,
    ),
  restoreVersion: (docId: string, versionId: string) =>
    request<DocumentDetail>(
      `/documents/${encodeURIComponent(docId)}/versions/${encodeURIComponent(versionId)}/restore`,
      json('POST'),
    ),
};

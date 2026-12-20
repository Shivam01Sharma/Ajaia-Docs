# Architecture — Ajaia Docs

## 1. Goal and interpretation

The prompt asked for a *lightweight collaborative document editor* within a 4–6 hour timebox. That is open-ended, so I read it as:

> **A small, deployable product where one person can write a well-formatted document, bring in existing files, and safely give other people view or edit access.**

"Collaborative" here means **sharing with roles**, not simultaneous multi-cursor editing. With a fixed timebox, I chose a narrow scope that works correctly from end to end over a broad scope that only half works.

## 2. Priorities and cuts

### What I prioritized

| Priority | Why |
|---|---|
| **Editing quality** | The editor is the product. Headings, lists, alignment, active toolbar states, shortcuts and undo/redo had to feel solid. |
| **Correct access control** | Sharing is the "collaborative" part. A permission bug is a real data leak, so it gets one source of truth and the most tests. |
| **File import** | People rarely start from a blank page. `.txt`, `.md` and `.docx` cover the most common cases. |
| **Persistence and autosave** | Losing someone's work is the worst failure an editor can have. |
| **Deployability** | A reviewer should be able to open a URL. One service, one command, a health check. |

### What I cut

| Cut | Reason |
|---|---|
| Real-time co-editing (CRDT / OT, presence, cursors) | Yjs plus a WebSocket server plus conflict handling is a project of its own. Last-write-wins is honest and documented. |
| Real authentication | Passwords, OAuth, hashing and reset flows are not what the exercise evaluates. Mocked login with seeded users keeps the sharing demo instant. |
| Comments and suggestions | They need anchored ranges that survive edits, which is complex to get right. |
| Folders and organization | Dashboard search plus owned/shared sections are enough at this scale. |

## 3. System overview

```mermaid
flowchart LR
  subgraph Browser
    UI[React SPA<br/>Tiptap editor]
  end
  subgraph Render["Render web service (single Node process)"]
    EX[Express 5]
    API["/api routers<br/>auth · users · documents · shares"]
    SVC["services<br/>access.getRole · documents · importer · sanitize"]
    STATIC["static client/dist<br/>+ SPA fallback"]
  end
  DB[(SQLite<br/>better-sqlite3)]

  UI -- "fetch /api (JSON, multipart)<br/>httpOnly uid cookie" --> EX
  UI -- "GET / , /d/:id , /assets/*" --> EX
  EX --> API --> SVC --> DB
  EX --> STATIC
```

```
Browser (React + Tiptap)
   │  JSON / multipart over HTTPS, cookie "uid"
   ▼
Express ── /api/auth ───────────── mocked login (seeded users)
   │      /api/users ──┐
   │      /api/documents ─┼─ requireUser ─► services ─► getRole() ─► SQLite
   │      /api/documents/:id/shares ┘
   └── everything else ─► client/dist (hashed assets cached 1 year, index.html no-cache)
```

In development, Vite serves the client on **:5173** and proxies `/api` to Express on **:4000**. In production, one Express process serves both on `PORT`.

## 4. Data model

```mermaid
erDiagram
  users ||--o{ documents : owns
  users ||--o{ document_shares : "is granted"
  documents ||--o{ document_shares : "is shared via"
  documents ||--o{ document_versions : "has history"
  users ||--o{ document_versions : authors
```

| Table | Columns | Notes |
|---|---|---|
| `users` | `id` TEXT PK, `email` TEXT UNIQUE (NOCASE), `name`, `avatar_color` | Seeded: Alice, Bob, Carol |
| `documents` | `id` TEXT PK (UUID), `title`, `content_html`, `owner_id` → users, `created_at`, `updated_at` | Index on `(owner_id, updated_at DESC)` |
| `document_shares` | `document_id` → documents, `user_id` → users, `role` CHECK IN (`viewer`,`editor`), `created_at` | PK `(document_id, user_id)` (one role per person). Index on `user_id`. |
| `document_versions` | `id` TEXT PK (UUID), `document_id` → documents (CASCADE), `title`, `content_html`, `created_by` → users, `created_at`, `reason` CHECK IN (`autosave`,`restore`,`import`,`created`) | Full snapshot of the *new* state. Index on `(document_id, created_at DESC)`. Max 50 per document. |

Foreign keys are enforced (`PRAGMA foreign_keys = ON`) with `ON DELETE CASCADE`, so deleting a document removes its shares and versions. File databases use WAL mode. The schema uses `CREATE TABLE IF NOT EXISTS`, and seeding runs only when `users` is empty. On every boot, any document with no versions (a database created before version history existed) gets a backfilled `created` snapshot, so old databases upgrade in place.

The **owner is not a row in `document_shares`**. Ownership lives on `documents.owner_id`, so an owner can never be downgraded by accident.

## 5. Access control

### One function decides

`server/src/services/access.ts` exports **`getRole(db, docId, userId)`**. It returns `'owner' | 'editor' | 'viewer' | null` from a single SQL query (documents LEFT JOIN document_shares). Every route goes through `requireRole(db, docId, userId, 'view' | 'edit' | 'own')` in `services/documents.ts`, which calls `getRole`. No route checks permissions on its own.

### 404 vs 403

| Situation | Response | Reason |
|---|---|---|
| Not signed in / unknown cookie | **401** `Please sign in to continue` | |
| Document doesn't exist **or** you have no access | **404** `Document not found` | The two cases are indistinguishable, so document IDs can't be probed to find out whether they exist. |
| You can see it but lack permission (viewer editing, editor sharing or deleting) | **403** | You already know it exists, so a clear "why not" is more helpful. |

### Permission matrix

| Action | Owner | Editor | Viewer | No access |
|---|:-:|:-:|:-:|:-:|
| Open / read document | ✅ | ✅ | ✅ | 404 |
| Edit content and title | ✅ | ✅ | 403 | 404 |
| See share list | ✅ | ✅ | ✅ | 404 |
| Share / change role / revoke | ✅ | 403 | 403 | 404 |
| Delete document | ✅ | 403 | 403 | 404 |
| List / preview versions | ✅ | ✅ | ✅ | 404 |
| Restore a version | ✅ | ✅ | 403 | 404 |

More rules: you can't share with yourself (400), an unknown email returns 404, and sharing someone who already has access **upserts** their role. The client mirrors these rules (read-only editor, View only banner, Share and Delete shown only to the owner), but **the server is the authority**.

## 6. Content storage: sanitized HTML vs Tiptap JSON

| | Sanitized HTML (chosen) | Tiptap / ProseMirror JSON |
|---|---|---|
| Import | marked and mammoth already output HTML, so no conversion step | Would need HTML → JSON on the server (ProseMirror schema in Node) |
| Export | Directly usable for Markdown (turndown) and print | Needs serialization first |
| Server-side safety | One `sanitize-html` allowlist validates everything stored | JSON must be validated against the schema |
| Editor fidelity | Tiptap parses HTML into its schema and normalizes unknown markup | Lossless and exact |
| Future CRDT | Would need migration | Closer to Yjs / ProseMirror collaboration |

The allowlist mirrors what the editor can produce: `p, br, strong, b, em, i, u, s, h1–h3, ul, ol, li, blockquote, code, pre, hr, a[href]`, plus only `text-align` styles. Allowed link schemes are `http`, `https` and `mailto`. Everything else (scripts, iframes, `on*` handlers, images, tables) is discarded.

## 7. Autosave

Implemented in `client/src/hooks/useAutosave.ts`.

| Aspect | Behavior |
|---|---|
| Debounce | Every edit restarts an **800 ms** timer, then `PATCH /api/documents/:id` sends `content_html`. |
| No overlapping requests | Only one save runs at a time. Edits made during a save are queued and sent right after it, so a slow, stale request can never overwrite a newer one. |
| Status | `idle` → `saving` (*Saving…*) → `saved` (*All changes saved*) or `error` (*Save failed — Retry*) |
| Failure | The unsaved value stays queued. **Retry** or the next keystroke re-sends it. |
| Leaving | A `beforeunload` warning appears while changes are unsaved, and pending changes flush when leaving the editor. |
| Title | Saved separately on Enter / blur. Empty titles are rejected (server: 1–200 chars, trimmed). |
| Concurrency | **Last write wins** across users. There is no merge. |

## 7b. Version history

Server logic lives in `server/src/services/versions.ts` (policy) and `routes/versions.ts` (3 endpoints, all through `requireRole` → `getRole`).

| Event | Snapshot |
|---|---|
| Create / import | One snapshot, reason `created` / `import` (same transaction as the insert). |
| PATCH that changes title or content | Reason `autosave`. **Coalesced:** if the latest snapshot is an `autosave` by the **same user** and less than **2 minutes** old, it is updated in place; otherwise a new one is inserted. A no-op save adds nothing. |
| Restore | Document takes the version's title + content, and a new `restore` snapshot is added (history is never rewritten). |
| Cap | After each insert, everything beyond the newest **50** for that document is deleted. |

**Why coalesce?** Autosave fires ~800 ms after typing stops, so one paragraph could create dozens of rows. Grouping per author per 2-minute window gives a readable timeline (like Google Docs) and bounded storage, while a change of author always starts a new version, so "who changed what" is preserved.

**Design details and tradeoffs**

- The window is **anchored** on the snapshot's `created_at` (not sliding), so a long editing session still yields roughly one version per 2 minutes instead of one giant version. The timestamp shown is when that burst started; the content is its latest state.
- `created`, `import` and `restore` snapshots are **never coalesced into**, so a restore point can't be silently overwritten by the next keystroke.
- **Full snapshots, not diffs:** simpler, restore is a single row read, and 50 × typical HTML size is small. A diff/patch store would save space but needs reconstruction logic and a diff UI.
- Ordering uses `created_at DESC, rowid DESC` so snapshots written in the same millisecond still sort deterministically.
- Last-write-wins still applies to the live document; history makes overwrites recoverable rather than preventing them.

**Client:** `VersionHistoryPanel.tsx` (slide-in, grouped by day, Esc / outside-click to close, full-width on mobile) and `VersionPreview.tsx` (read-only Tiptap instance using the same `createEditorExtensions()` as the live editor, so typography matches). Before listing or restoring, the editor **awaits `useAutosave().flush()`** so pending typing reaches the server first; if that save fails, the restore is refused. Restored content is loaded with `setContent(html, { emitUpdate: false })`, so it does not trigger a duplicate autosave.

## 8. File import pipeline

```
multipart "file" ─► multer (memory, 5 MB, 1 file, extension filter)
               ─► importer.importFile(name, buffer)
                    .txt  → escape → <p> per blank-line block, <br> per newline
                    .md   → marked.parse
                    .docx → mammoth.convertToHtml  (corrupt → 400)
               ─► sanitize(html)  (same allowlist as saves)
               ─► createDocument(title = filename without extension, ≤200 chars)
               ─► 201 + new document → client opens it
```

Multer errors are mapped to friendly `{ error }` messages in the central error handler.

## 9. Security notes

| Concern | Mitigation |
|---|---|
| XSS via stored content | Server-side `sanitize-html` allowlist on **every** write path (PATCH and import), not only in the client |
| Session theft by scripts | Session cookie is `httpOnly`, `sameSite=lax`, and `secure` in production (`trust proxy` set for Render) |
| SQL injection | All queries are **prepared statements** with bound parameters (better-sqlite3) |
| Upload abuse | 5 MB limit, one file, extension allowlist, in-memory only (nothing written to disk) |
| Oversized JSON | `express.json({ limit: '1mb' })` returns 413 |
| Input validation | zod schemas for every body. Errors are returned as `{ error }`. |
| Information leakage | 404 for no access, a generic 500 message, `x-powered-by` disabled |
| **Known gap** | Mocked auth: the cookie holds the raw user id and isn't signed. Fine for a demo, not for production. |

## 10. Testing strategy

| Layer | How |
|---|---|
| API (automated) | **43 Vitest + Supertest tests** in 5 files. Each test runs `createApp(db)` against a fresh **in-memory** SQLite DB. |
| End-to-end (scripted) | curl against the **production build** with separate cookie jars: SPA and static serving, formatting round-trip, persistence across a real restart, viewer → editor flow, outsider 404, `.txt`/`.md`/real `.docx` import, `.exe` and 6 MB rejection (31/31 checks) |
| UI (manual) | [`docs/MANUAL_QA.md`](docs/MANUAL_QA.md): an 11-section browser checklist with two simultaneous users |
| Types | TypeScript `strict` in client and server. `npm run build` type-checks both. |

| Test file | Covers |
|---|---|
| `auth.test.ts` | 401 without or with a forged cookie, unknown or malformed email, case-insensitive login, `/me`, logout |
| `documents.test.ts` | Create + list, rename/content persistence, 200-char title limit, empty PATCH, `<script>`/`onerror` stripping, owner-only delete |
| `sharing.test.ts` | Outsider 404, shared list with role and owner, viewer → editor → removed lifecycle, role PATCH, editor can't share, no self-share, unknown email, invalid role |
| `versions.test.ts` | `created`/`import` snapshots, same-user coalescing, no-op save, new version after the 2-min window (fake clock), other-user edit → new version, newest-first with author, viewer list/read but restore 403, outsider 404, restore content + `restore` version, restore point not overwritten, foreign version id 404, 50-version cap, cascade delete, seeded Welcome history |
| `import.test.ts` | `.txt` paragraphs and title, `.md` headings and bold, sanitized embedded HTML, `.exe` rejected, empty file, missing file, corrupt `.docx` |

## 11. Deployment

**Choice:** one Render web service (`render.yaml` Blueprint). Express serves `/api` and `client/dist` with an SPA fallback. This means one URL, no CORS, cookies on the same origin, and a single health check (`/api/health`).

**Tradeoff:** SQLite lives on the free tier's **ephemeral disk**. Data resets on redeploy, restart or spin-down, and the seed runs again on boot, so the demo always starts from a known state. This is a deliberate choice for a demo, and it is documented.

**Making it persistent:**

| Option | Change needed |
|---|---|
| Render persistent disk (paid) | Mount a disk at e.g. `/var/data` and set `DATABASE_PATH=/var/data/app.db`. **No code change.** |
| Postgres | Swap `better-sqlite3` for `pg` behind the existing service layer (all SQL is in `db.ts`, `services/*` and `routes/shares.ts`), port the schema (`TEXT` UUIDs → `uuid`, `COLLATE NOCASE` → `citext` / `lower()`), and make the handlers async. |

## 12. What I'd build next (2–4 more hours, in priority order)

1. **Real auth:** signed session cookies (or JWT) plus magic-link or OAuth login, replacing the raw user id cookie.
2. **Conflict safety:** send `updated_at` with each PATCH and return 409 on a stale write, with a "reload / overwrite" prompt. This is the cheapest step up from last-write-wins.
3. **Persistent production data:** Render disk or Postgres (see above).
4. **Version diffs:** highlight what changed between a version and the current document, and let users name versions.
5. **Client tests:** Vitest + Testing Library for `useAutosave` and the role-based UI, plus a Playwright smoke test of the sharing flow.
6. **Real-time co-editing:** Tiptap Collaboration + Yjs over WebSockets, storing Yjs updates alongside HTML.

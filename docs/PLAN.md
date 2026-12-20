# Ajaia Docs — Build Plan (source of truth for all phases)

## Product
Lightweight collaborative document editor (Google Docs–inspired). Name: **Ajaia Docs**.

## Stack
- Monorepo, npm workspaces: `server/` and `client/`. Root `package.json` scripts: `dev`, `build`, `start`, `test`.
- Server: Node 22+, Express, TypeScript (tsx for dev), better-sqlite3, multer (memory, 5 MB limit), mammoth (.docx), marked (.md), zod validation.
- Client: React + Vite + TypeScript, Tiptap (StarterKit, Underline, Placeholder, TextAlign), React Router. Plain CSS with CSS variables — clean, modern, attractive (Inter font, soft shadows, indigo accent).
- Tests: Vitest + Supertest (server).
- Deploy: single Render web service. Express serves `client/dist` + `/api`. `render.yaml` included. DB file path from `DATABASE_PATH` env (default `./data/app.db`).

## Data model (SQLite)
- users(id, email UNIQUE, name, avatar_color)
- documents(id TEXT uuid, title, content_html TEXT, owner_id, created_at, updated_at)
- document_shares(document_id, user_id, role CHECK in ('viewer','editor'), created_at, PK(document_id,user_id))
- Seed users on boot if absent: alice@ajaia.dev (Alice Chen), bob@ajaia.dev (Bob Patel), carol@ajaia.dev (Carol Diaz). Seed one welcome doc owned by Alice shared with Bob as editor.

## Auth (mocked, documented)
- `POST /api/auth/login {email}` → must be seeded user → sets httpOnly cookie `uid`. `POST /api/auth/logout`, `GET /api/auth/me`.
- Middleware `requireUser` → 401 if missing/invalid.

## API
- `GET /api/users` (for share picker, excludes self)
- `GET /api/documents` → `{ owned: [...], shared: [...] }` with role, owner name, updated_at
- `POST /api/documents {title?}` → creates "Untitled document"
- `GET /api/documents/:id` → doc + `role` (owner|editor|viewer); 404 if no access (don't leak existence)
- `PATCH /api/documents/:id {title?, content?}` → owner/editor only (403 for viewer); title 1–200 chars trimmed
- `DELETE /api/documents/:id` → owner only
- `POST /api/documents/import` multipart `file` → .txt/.md/.docx only (check extension + size), → new doc, returns it; 400 with clear message otherwise
- `GET /api/documents/:id/shares`, `POST /api/documents/:id/shares {email, role}` (owner only; can't share with self; upsert role), `DELETE /api/documents/:id/shares/:userId` (owner only)
- Consistent error shape `{ error: string }`, central error handler.
- Import: .txt → paragraphs; .md → marked → HTML; .docx → mammoth → HTML.
- Content stored as **HTML** (Tiptap reads/writes HTML), sanitized on server with sanitize-html allowlist matching editor features.

## Client UX
- Login page: pick a seeded user card (one click) + email field.
- Dashboard: top bar (logo, user avatar, logout), "New document" + "Import file" buttons (state supported types: .txt, .md, .docx, max 5 MB), tabs/sections "Owned by me" and "Shared with me" (badge with role + owner name), doc cards with title, updated time, delete (owner only), empty states.
- Editor page: editable title (inline, saves on blur/Enter), toolbar (Bold, Italic, Underline, H1, H2, H3, paragraph, bullet list, numbered list, blockquote, align, undo/redo) with active states + keyboard shortcuts, autosave debounced 800 ms with status "Saving… / All changes saved / Save failed — retry", Share button (owner) opens modal: add by email/select user + role, list current shares with role change/remove. Viewer → read-only editor + "View only" banner. Export menu: Markdown (.md via turndown) and PDF (window.print with print stylesheet).
- Toasts for errors, loading skeletons, 404/403 pages, responsive.

## Tests (server/tests)
Auth required; create/list/get/update; viewer cannot edit (403); non-shared user gets 404; owner shares → appears in recipient's "shared"; cannot share with self; import .txt and .md creates doc; rejects .exe; title validation; sanitization strips <script>. Use in-memory DB (`DATABASE_PATH=:memory:`), app factory `createApp(db)`.

## Docs to produce (root)
README.md, ARCHITECTURE.md, AI_WORKFLOW.md, SUBMISSION.md, VIDEO_URL.txt, VIDEO_SCRIPT.md, docs/screenshots/.

## Scope cuts (state in docs)
No real-time co-editing (last-write-wins), no real auth/passwords, no comments/version history, SQLite on Render free disk is ephemeral (reseeds on restart) — documented.

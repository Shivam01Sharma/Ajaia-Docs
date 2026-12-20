# Submission — Ajaia Docs

**Role:** AI-Native Full Stack Developer (Ajaia LLC take-home)

| | |
|---|---|
| **Live app** | LIVE_URL_HERE |
| **Walkthrough video** | see [`VIDEO_URL.txt`](VIDEO_URL.txt) |
| **Run locally** | `npm install && npm run dev` → http://localhost:5173 (Node 22+) |

## Test accounts (mocked login: click a user card, or type the email)

| User | Email | Use it as |
|---|---|---|
| Alice Chen | `alice@ajaia.dev` | Owner (owns the seeded "Welcome to Ajaia Docs" doc) |
| Bob Patel | `bob@ajaia.dev` | Collaborator (seeded as editor on the Welcome doc) |
| Carol Diaz | `carol@ajaia.dev` | Outsider (no access) |

---

## Included files

| Path | Description |
|---|---|
| `README.md` | Overview, features, setup, env vars, upload types, API, deploy, limitations |
| `ARCHITECTURE.md` | Scope decisions, system diagram, data model, access control, tradeoffs, next steps |
| `AI_WORKFLOW.md` | How Claude Code was used, what I corrected, how I verified |
| `SUBMISSION.md` | This file |
| `VIDEO_URL.txt` | Link to the walkthrough video |
| `docs/MANUAL_QA.md` | 11-section browser QA checklist |
| `docs/PLAN.md` | Build spec written before coding (source of truth for every phase) |
| `package.json` / `package-lock.json` | npm workspaces and root scripts (`dev`, `build`, `start`, `test`) |
| `render.yaml` | Render Blueprint: one web service, health check, env vars |
| `.env.example` | Documented environment variables |
| `.nvmrc` | Node 22 pin |
| `.gitignore` | Ignores `node_modules`, `dist`, local DB files, `.env` |
| `client/` | React 18 + Vite + Tiptap SPA (`src/pages`, `src/components`, `src/hooks`, `src/styles`, …) |
| `server/` | Express 5 + SQLite API (`src/routes`, `src/services`, `src/middleware`) |
| `server/tests/` | 43 Vitest + Supertest tests: auth, documents, sharing, import, version history |
| `docs/screenshots/` | Screenshot checklist (`README.md`) and captured images |

---

## How to review in 3 minutes

Open the live URL (or `npm run build && npm start` → http://localhost:4000). Use a normal and an incognito window if you want both users visible at once.

| # | As | Do this | Expect |
|---|---|---|---|
| 1 | — | Open the app | Login page with three demo-user cards |
| 2 | Alice | Click **Alice Chen** | Dashboard: "Welcome to Ajaia Docs" under *Owned by me* |
| 3 | Alice | **New document**, type a heading and some **bold** text, rename the title | Status shows *Saving…* → *All changes saved* |
| 4 | Alice | Hard-refresh the page | Title and formatting persist |
| 5 | Alice | **Share** → pick **Bob** → role **Viewer** → add | Bob listed as Viewer |
| 6 | Alice | Top bar → **Log out** | Back to login |
| 7 | Bob | Click **Bob Patel** | The new doc appears under **Shared with me** with a *Viewer* badge and Alice as owner |
| 8 | Bob | Open it | **View only** banner, disabled toolbar, text can't be edited |
| 9 | Alice | (other window, or sign back in) Share modal → change Bob to **Editor** | Role updates instantly |
| 10 | Bob | Refresh the doc | Banner gone, Bob can edit, autosave works |
| 11 | Carol | Sign in as Carol and paste the doc URL | *Document not found* (no leak that it exists) |
| 12 | Alice | Open *Welcome to Ajaia Docs* → **History** icon (top right) | Timeline grouped by day with Alice and Bob versions; click the oldest → read-only preview → **Restore this version** → confirm → content rolls back, a *Restored* entry appears |
| Bonus | any | Dashboard → **Import file** with a `.md` / `.docx` | New doc with headings and bold preserved. A `.pdf` is rejected with a clear message. |

---

## What is working

- Mocked login with seeded users, persistent cookie session, sign out
- Dashboard with *Owned by me* / *Shared with me* tabs, title search, grid / list toggle, page-preview cards, role and owner badges, user menu, empty states, skeletons
- Rich-text editor: headings, bold / italic / underline / strike, lists, quote, horizontal line, alignment, clear formatting, undo / redo, shortcuts
- Inline rename (1–200 chars), debounced autosave with Saving / Saved / Failed + Retry
- Import `.txt`, `.md`, `.docx` (max 5 MB) with clear rejection messages
- Sharing as viewer or editor, role change, revoke, copy link, "General access: Restricted" indicator. Owner-only share and delete.
- Server-enforced access control through one `getRole` function. 404 for no access, 403 for insufficient role.
- Server-side HTML sanitization on every write
- Export to Markdown and PDF (print)
- **Stretch implemented — version history:** timeline panel grouped by day, read-only preview, restore (owner/editor) with confirmation, 2-minute same-author coalescing, 50-version cap, seeded history on the Welcome doc
- Production build served by Express on one port, `render.yaml` Blueprint, `/api/health`
- 43/43 automated API tests passing, plus scripted end-to-end checks against the production build (31/31 core + version-history smoke: coalescing, authors, restore, viewer 403, outsider 404)

## What is incomplete / limitations

- No real-time co-editing. Concurrent edits are **last write wins**.
- Authentication is mocked: no passwords, and the cookie holds the raw user id.
- On Render's free tier the SQLite data is **ephemeral** and is re-seeded after a redeploy or spin-down.
- No comments, folders or full-text search. Version history has no diff view and keeps the latest 50 versions.
- Import drops images, tables and complex Word styling. No PDF import.
- Automated tests cover the API only. The UI is covered by the manual QA checklist.

## What I'd build next (2–4 hours)

1. Real auth (signed sessions + magic link / OAuth)
2. Stale-write detection (`updated_at` check → 409 + reload prompt)
3. Persistent production storage (Render disk or Postgres)
4. Version diffs and named versions
5. Client tests (Testing Library) + a Playwright sharing smoke test
6. Real-time co-editing with Yjs + Tiptap Collaboration

# Ajaia Docs

> A lightweight, Google-Docs-inspired document editor: write rich text, import files, and share documents with teammates as **viewers** or **editors**.

**Live demo:** LIVE_URL_HERE
**Walkthrough video:** see [`VIDEO_URL.txt`](VIDEO_URL.txt)

---

## Features

| Area | What you get |
|---|---|
| **Rich-text editing** | Tiptap editor with Paragraph / H1 / H2 / H3, **bold**, *italic*, underline, strikethrough, bulleted & numbered lists, blockquote, horizontal line, left / center / right alignment, clear formatting, undo / redo. Active states on toolbar buttons and keyboard shortcuts (Ctrl+B / I / U, Ctrl+Z / Y). |
| **Autosave** | Debounced 800 ms autosave with a live status: *Saving…* → *All changes saved* → *Save failed — Retry*. Warns before closing a tab with unsaved changes. |
| **Rename** | Click the title to edit inline; saves on Enter / blur. Titles are trimmed and must be 1–200 characters. |
| **Dashboard** | Time-of-day greeting, **Owned by me** / **Shared with me** tabs with counts, title search in the top bar, **grid / list view** toggle, cards with a page-preview thumbnail, owner avatar and role pill, user menu (name, email, sign out), loading skeletons, empty states. |
| **File import** | Upload `.txt`, `.md` or `.docx` (max 5 MB) to create a new document named after the file. |
| **Sharing** | Owners share by email or user picker as *Viewer* or *Editor*, change roles, or revoke access. The share dialog shows a *General access: Restricted* row (only listed people can open the doc) and a **Copy link** button. |
| **Access control** | Viewers get a read-only editor with a **View only** banner. Users without access get *Document not found* (404), so a document's existence is never leaked. |
| **Export** | Markdown download (`.md`, via turndown) and PDF (browser print dialog with a dedicated print stylesheet). |
| **Version history** | Header **History** button opens a slide-in timeline grouped by day (*Today*, *Yesterday*, date) with author avatars, reason labels (*Edited / Restored / Imported / Created*) and a *Current version* tag. Click any version for a read-only preview; owners and editors can **Restore** it after a confirmation. Rapid autosaves by one person within 2 minutes are grouped into one version; the latest 50 are kept. The seeded Welcome doc ships with real history by Alice and Bob. |
| **Delete** | Owner-only, with a confirmation dialog. Shares are removed with the document. |
| **Polish** | Consistent design system (tokens for colour, type, spacing, radius, shadow), Inter UI + Source Serif 4 document text, toasts, 404 page, responsive layout (375 px → desktop), keyboard-accessible modals (Esc closes), visible focus rings. |

---

## Test accounts

Authentication is **mocked** for the take-home: there are no passwords. On the login page, **click a demo user card**, or **type their email** (not case-sensitive).

| User | Email | Suggested role in a demo |
|---|---|---|
| Alice Chen | `alice@ajaia.dev` | Document owner |
| Bob Patel | `bob@ajaia.dev` | Collaborator (viewer → editor) |
| Carol Diaz | `carol@ajaia.dev` | Outsider (no access) |

On first boot the database is seeded with these three users and one document, **"Welcome to Ajaia Docs"**, owned by **Alice** and shared with **Bob as editor**.

> Tip: use one normal and one incognito window to be signed in as two users at once.

---

## Tech stack

| Layer | Technology |
|---|---|
| Client | React 18, Vite, TypeScript, React Router 7, Tiptap 3 (StarterKit, Underline, TextAlign, Placeholder), lucide-react icons, turndown, plain CSS with design tokens |
| Server | Node.js 22, Express 5, TypeScript, better-sqlite3, zod (validation), multer (uploads), mammoth (`.docx`), marked (`.md`), sanitize-html, cookie-parser |
| Tests | Vitest + Supertest (43 API tests, in-memory SQLite) |
| Tooling | npm workspaces (`client/`, `server/`), concurrently, tsx, cross-env |
| Deploy | One Render web service defined by `render.yaml` |

---

## Prerequisites

- **Node.js 22 or newer** (pinned in `.nvmrc` and `engines`; `better-sqlite3` 13, Vitest 5 and concurrently 10 all require Node ≥ 22)
- npm 10+ (bundled with Node 22)

---

## Local setup

```bash
# 1. Install all workspace dependencies (client + server)
npm install

# 2. Run in development mode (hot reload for both)
npm run dev
#    Client (Vite):   http://localhost:5173   ← open this
#    API (Express):   http://localhost:4000   (Vite proxies /api → :4000)

# 3. Run the API test suite
npm test

# 4. Production build + start (Express serves the built SPA and the API)
npm run build && npm start
#    App: http://localhost:4000
```

| Script | What it does |
|---|---|
| `npm run dev` | Runs `tsx watch` server and Vite client together |
| `npm run dev:server` / `npm run dev:client` | Run either side on its own |
| `npm test` | Vitest + Supertest suite in `server/tests` |
| `npm run build` | Builds the client (`tsc` + `vite build`), then the server (`tsc`) |
| `npm start` | `NODE_ENV=production node server/dist/index.js` (via cross-env) |

---

## Environment variables

All are optional. See [`.env.example`](.env.example). The server reads them from the process environment.

| Variable | Default | Purpose |
|---|---|---|
| `PORT` | `4000` | HTTP port. Render injects this automatically. |
| `DATABASE_PATH` | `./data/app.db` | SQLite file, relative to the process cwd. Its folder is created if missing. `:memory:` is used by tests. |
| `NODE_ENV` | (unset) | `production` enables static SPA serving and `secure` cookies. Set by `npm start` and `render.yaml`. |
| `CLIENT_DIST` | `client/dist` (resolved from the server file) | Optional override for the built client location. |

---

## Supported upload types

**Import file** on the dashboard creates a new document whose title is the file name without its extension.

| Type | Conversion |
|---|---|
| `.txt` | HTML-escaped. Blank lines split paragraphs (`<p>`), single newlines become `<br>`. |
| `.md` | Parsed with **marked** → HTML (headings, bold, lists, code, quotes…). |
| `.docx` | Converted with **mammoth** → HTML (headings, bold/italic, lists). A corrupt file returns a clear 400. |

All imported HTML goes through the same **sanitize-html allowlist** as editor saves.

| Rule | Error message |
|---|---|
| Any other extension (`.exe`, `.pdf`, …) | `Unsupported file type. Supported: .txt, .md, .docx` |
| Larger than 5 MB | `File is too large. Maximum size is 5 MB.` |
| Empty file | `The uploaded file is empty` |

---

## Project structure

```
ajaia-docs/
├── package.json            # npm workspaces + root scripts (dev, build, start, test)
├── render.yaml             # Render Blueprint (one web service)
├── .env.example  .nvmrc    # env reference, Node 22 pin
├── client/                 # React + Vite SPA
│   ├── index.html
│   ├── vite.config.ts      # dev server :5173, proxies /api → :4000
│   └── src/
│       ├── App.tsx         # routes: /login, /, /d/:id (lazy), * (404)
│       ├── api/            # fetch client + shared types
│       ├── components/     # Toolbar, ShareModal, VersionHistoryPanel, VersionPreview, ExportMenu, ImportButton, …
│       ├── context/        # AuthContext (session state)
│       ├── hooks/          # useAutosave (debounced, non-overlapping saves)
│       ├── lib/            # demo users, file helpers (Markdown export), formatting, shared editor extensions
│       ├── pages/          # LoginPage, DashboardPage, EditorPage, NotFoundPage
│       └── styles/         # tokens, base, components, editor, history, pages, print CSS
├── server/                 # Express API (TypeScript)
│   ├── src/
│   │   ├── index.ts        # boot: open DB, listen on PORT
│   │   ├── app.ts          # createApp(db): middleware, /api routes, SPA serving
│   │   ├── db.ts           # schema + seed data (incl. Welcome-doc version history)
│   │   ├── errors.ts       # HttpError + central { error } handler
│   │   ├── middleware/     # requireUser (cookie → user)
│   │   ├── routes/         # auth, users, documents, shares, versions
│   │   └── services/       # access (getRole), documents, versions (snapshot policy), importer, sanitize
│   └── tests/              # auth, documents, sharing, import, versions (+ helpers)
└── docs/
    ├── PLAN.md             # build spec written before coding
    ├── MANUAL_QA.md        # browser click-through checklist
    └── screenshots/        # screenshot checklist + images
```

### API at a glance

| Method & path | Who | Notes |
|---|---|---|
| `GET /api/health` | anyone | Health check used by Render |
| `POST /api/auth/login` · `POST /api/auth/logout` · `GET /api/auth/me` | — | Mocked cookie session |
| `GET /api/users` | signed in | Share picker, excludes the caller |
| `GET /api/documents` | signed in | `{ owned, shared }` |
| `POST /api/documents` | signed in | Creates "Untitled document" |
| `POST /api/documents/import` | signed in | Multipart field `file` |
| `GET /api/documents/:id` | owner / editor / viewer | 404 if no access |
| `PATCH /api/documents/:id` | owner / editor | `title` and/or `content_html`; 403 for viewers |
| `DELETE /api/documents/:id` | owner | |
| `GET /api/documents/:id/shares` | any role | Owner + share list |
| `POST /api/documents/:id/shares` | owner | `{ email, role }`, upserts the role |
| `PATCH /api/documents/:id/shares/:userId` | owner | `{ role }` |
| `DELETE /api/documents/:id/shares/:userId` | owner | Revokes access |
| `GET /api/documents/:id/versions` | any role | `{ versions }` newest first: id, title, created_at, reason, author — no content |
| `GET /api/documents/:id/versions/:versionId` | any role | Full version incl. `content_html`; 404 if it belongs to another doc |
| `POST /api/documents/:id/versions/:versionId/restore` | owner / editor | Restores title + content, adds a `restore` version, returns the document; 403 for viewers |

Every error response has the shape `{ "error": "message" }`.

---

## Deploying to Render (Blueprint)

The whole app runs as **one** Render web service: Express serves `/api` and the built React SPA.

1. Push this repository to GitHub or GitLab.
2. In Render: **New → Blueprint**, then select the repository. Render detects `render.yaml`.
3. Approve the plan. It creates the `ajaia-docs` web service (free plan) with:
   - Build: `npm install --include=dev && npm run build`
   - Start: `npm start`
   - Health check: `/api/health`
   - Env: `NODE_ENV=production`, `DATABASE_PATH=./data/app.db`, `NODE_VERSION=22`
4. Wait for the first deploy, open the `*.onrender.com` URL, and sign in as a demo user.

> **Free-tier caveat:** Render's free disk is ephemeral. The SQLite file is wiped on every redeploy or restart (including spin-down after inactivity), and the demo data is **re-seeded** on the next boot. See [ARCHITECTURE.md](ARCHITECTURE.md#deployment) for how to make it persistent.

---

## Known limitations

- **No real-time co-editing.** Two people editing at the same time use *last write wins*. Others see changes after a refresh.
- **Mocked authentication.** No passwords, only the three seeded users, and the session cookie holds the user id directly. This is not production-safe.
- **Ephemeral data on Render free tier** (see above).
- **Version history stores full snapshots** (not diffs) and keeps the latest 50 per document; there is no side-by-side diff view.
- **No comments, suggestions, folders or document search across content** (search filters titles on the dashboard only).
- **Import is one-way and limited:** images, tables and complex `.docx` styling are dropped by the sanitizer allowlist. PDF import is not supported.
- **PDF export** relies on the browser's print dialog ("Save as PDF").
- Automated tests cover the **API**. The UI is verified with the manual checklist in [`docs/MANUAL_QA.md`](docs/MANUAL_QA.md).

---

## More documentation

| File | Contents |
|---|---|
| [ARCHITECTURE.md](ARCHITECTURE.md) | Design decisions, data model, access control, tradeoffs |
| [AI_WORKFLOW.md](AI_WORKFLOW.md) | How AI tools were used and verified |
| [SUBMISSION.md](SUBMISSION.md) | Deliverables list and a 3-minute review guide |
| [docs/MANUAL_QA.md](docs/MANUAL_QA.md) | Browser click-through checklist |

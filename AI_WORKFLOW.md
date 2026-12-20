# AI Workflow

## Tools and process

| Tool | Role |
|---|---|
| **Claude Code** (Claude Opus model, in the terminal) | Primary pair-programmer: wrote code, ran commands and tests, drafted docs |

I started with a planning session with Claude to turn the brief into a spec, [`docs/PLAN.md`](docs/PLAN.md), which defines the stack, data model, API, UX and scope cuts. I reviewed and adjusted it before any code was written, and decided the scope cuts. I then ran the build **phase by phase** with detailed prompts (also drafted with Claude and reviewed by me): server → tests → client → production/deploy → docs → version history (stretch) → UI redesign. Each phase ended with me reviewing the diff and running the checks before moving on. I kept a running log of every issue found and fixed; the table below comes from it.

## Where AI materially sped things up

- **Scaffolding:** npm workspaces, TypeScript configs, Vite proxy, root scripts.
- **Express routes:** CRUD, sharing, multer upload and the central `{ error }` handler, all generated against the API I specified.
- **Tiptap toolbar:** buttons, active states, heading dropdown and alignment, which saved a lot of trial and error with the Tiptap v3 API.
- **Test cases:** a first draft of the 29 Supertest cases from the test list in the spec, which I then reviewed for missing edge cases.
- **Docs:** first drafts of this documentation, which I checked against the code.

## What I changed, rejected or caught

| AI produced / assumed | What I caught | Fix |
|---|---|---|
| Plan to store **Tiptap JSON** | Import (marked/mammoth) and export (turndown/print) all work in HTML, and JSON is harder to sanitize on the server | Switched to **sanitized HTML** with one server-side allowlist |
| `requireUser` mounted on the whole `/api` router | Signed-out requests to an unknown API route returned **401 instead of 404** | Scoped it to `/users` and `/documents` only |
| E2E "restart" step killed only the `npm` wrapper | The `npm → cross-env → node` tree survived, so the persistence check could pass against the **old** server | Killed by the PID listening on the port and **asserted the PID changed** (13712 → 30336) before checking data |
| Node **20** in `render.yaml`, `.nvmrc` and `engines` | Checked each package's `engines`: Vitest 5 and concurrently 10 need **Node ≥ 22**, so the Render build would likely have failed | Bumped all three to 22 |
| Tiptap v3 pulled in `@types/react` 19 while the client pinned 18; an npm `overrides` workaround was added | Builds passed locally (only one copy installed) but the **first Render deploy failed**: a clean install put both 18 and 19 in `node_modules`, so every JSX component failed to type-check | Removed the override and aligned the client on `@types/react` 19; reproduced Render with a clean reinstall to confirm |
| `better-sqlite3` 13 (latest) | It ships no prebuilt binaries, so a clean install compiles C++ from source, which fails without Python and build tools | Pinned `better-sqlite3` ^12.11 (prebuilt binaries for Node 20–26) |
| StarterKit plus a separate Underline extension | StarterKit v3 **already bundles** Underline, so it was registered twice | Disabled it in StarterKit and kept the standalone extension |
| Editor shipped in the main bundle | Main bundle was 654 kB | Lazy-loaded the editor route, bringing it to **224 kB** |
| `npm start` as `NODE_ENV=production node …` | Doesn't work in Windows shells | Used `cross-env` |
| Version restore flushed pending autosave, but `flush()` returned immediately while a save was **in flight** | That in-flight PATCH could land **after** the restore and silently overwrite it | `flush()` now awaits the running save (and anything queued behind it); restore is refused if anything is still unsaved |
| Seeded version history dated "now" | Alice's first real edit would merge into the seed version instead of creating a new one, confusing the demo | Dated the newest seeded version 2 h in the past |
| UI redesign: amber-on-amber view-only banner | Poor contrast | Switched to the info palette |
| UI redesign: global `:focus-visible { border-radius }` | Silently squared round buttons on keyboard focus | Removed it |
| UI redesign: Share / Export collapse to icons on phones | No accessible name for screen readers | Added `aria-label`s |

## How I verified

1. **Automated tests:** 43 Vitest + Supertest tests (auth, CRUD, validation, sanitization, sharing and roles, 404-vs-403, import, version history), all passing.
2. **curl end-to-end against the production build:** 31/31 checks with separate cookie jars, including a real server restart and a real `.docx`.
3. **Manual QA in the browser:** [`docs/MANUAL_QA.md`](docs/MANUAL_QA.md), with two users signed in at once.
4. **Reading diffs by hand,** especially every line touching `getRole` / `requireRole`.
5. **TypeScript `strict`** in client and server. The build fails on type errors.

## Where I did not trust AI

- **Permission logic.** I read `services/access.ts` and every `requireRole` call myself and checked the owner/editor/viewer matrix against the tests. The 404-for-no-access rule was my decision.
- **Sanitization.** I kept the allowlist as narrow as the editor's features, and confirmed with tests that `<script>`, `onerror` and HTML embedded in Markdown are stripped.
- **Claims in the docs.** Commands, ports, routes and test counts were re-checked against the code before submitting.

## My own notes

<!-- TODO: add personal observations, e.g. what surprised me, where AI slowed me down, what I'd do differently next time. -->
TODO

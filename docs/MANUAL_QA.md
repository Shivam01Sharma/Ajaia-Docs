# Ajaia Docs — Manual QA Checklist

A 10-minute click-through against the **production build** (`npm run build && npm start` → http://localhost:4000, or the live Render URL).
Use **two browsers / one normal + one incognito window** so two users can be signed in at once.

| Demo user | Email | Used for |
|---|---|---|
| Alice Chen | `alice@ajaia.dev` | Owner |
| Bob Patel | `bob@ajaia.dev` | Collaborator (viewer → editor) |
| Carol Diaz | `carol@ajaia.dev` | Outsider (no access) |

> Mark each box ✅ / ❌. Write any ❌ with steps to reproduce at the bottom.

---

## 1. Sign-in & session
- [ ] Login page shows **Continue as a demo user** with Alice, Bob, Carol. One click signs you in.
- [ ] Manual email login works (`ALICE@ajaia.dev`, any capitalization). An unknown email shows a clear inline error.
- [ ] Refresh the dashboard: you stay signed in.
- [ ] Sign out returns you to login. Visiting `/` again does not reveal documents.
- [ ] Repeat sign-in as **Bob** and **Carol**: each sees only their own data.

## 2. Dashboard
- [ ] A new user sees friendly empty states ("No documents yet" / "Nothing shared with you yet").
- [ ] **New document** opens the editor with title "Untitled document".
- [ ] Search filters the list live. The ✕ button clears it. A query with no results shows "No matching documents".
- [ ] Owned and Shared lists are separate. Shared cards show the owner and role badge.
- [ ] Greeting matches the time of day ("Good morning, Alice").
- [ ] Grid / List toggle switches the layout.
- [ ] Avatar menu shows name + email and **Sign out** works.

## 3. Editor: formatting toolbar
Type a line of text, then check each button (active state highlights when the cursor is inside formatted text):
- [ ] Paragraph / **Heading 1 / 2 / 3** dropdown
- [ ] **Bold**, *Italic*, <u>Underline</u>, ~~Strikethrough~~
- [ ] Bulleted list, Numbered list, Quote, Horizontal line
- [ ] Align left / center / right
- [ ] Clear formatting
- [ ] Undo / Redo (also Ctrl+Z / Ctrl+Y)
- [ ] Keyboard shortcuts: Ctrl+B, Ctrl+I, Ctrl+U

## 4. Autosave & rename
- [ ] While typing, the status shows **Saving…**, then a saved state within ~1 s of stopping.
- [ ] Click the title, rename it to "QA Test Doc", press Enter / blur. The new title is kept.
- [ ] An empty title is rejected or reverted (never saved blank).
- [ ] Stop the server for a moment and type: **Save failed** + **Retry** appear. Restart the server, click Retry, and it saves.

## 5. Persistence
- [ ] Hard-refresh (Ctrl+Shift+R) the editor: title and **all formatting** are intact.
- [ ] Go back to the dashboard: the doc shows an updated "edited" time.
- [ ] Restart the server (`npm start` again): the doc is still there.

## 6. Sharing (as Alice, the owner)
- [ ] **Share** opens the modal. The user picker lists Bob and Carol, but not Alice.
- [ ] Share with **Bob as Viewer**. He appears in the access list with a "Viewer" role.
- [ ] The dialog shows **General access: Restricted**. **Copy link** copies the document URL and shows a toast.
- [ ] Sharing with yourself or an unknown email shows a clear error.
- [ ] Change Bob's role to **Editor** in the dropdown. The change shows instantly and survives reopening the modal.
- [ ] **Remove access** removes Bob from the list.
- [ ] Re-share Bob as **Viewer** for the next section.

## 7. Viewer & editor experience (as Bob)
- [ ] The doc appears under **Shared with me** with a Viewer badge.
- [ ] Opening it shows the **View only** banner. The toolbar is disabled, the text can't be edited and the title can't be renamed.
- [ ] Alice upgrades Bob to Editor. After Bob refreshes, the banner is gone and he can edit. Alice sees his changes after refreshing.
- [ ] Bob cannot delete or share Alice's doc (no Delete/Share controls, or a clear message).
- [ ] **Carol** pasting the doc URL sees "Document not found" (no leak that it exists).

## 8. Import
- [ ] **Import file** accepts `.txt`, `.md` and `.docx`. Each creates a new doc named after the file, and a toast says "Imported …".
  - [ ] `.txt`: blank lines become paragraphs
  - [ ] `.md`: headings, bold and lists render
  - [ ] `.docx`: headings and bold carry over
- [ ] `.exe` / `.pdf` is rejected with "Unsupported file type. Supported: .txt, .md, .docx".
- [ ] A file over 5 MB is rejected with "File is too large. Maximum size is 5 MB."

## 9. Export
- [ ] **Export → Markdown** downloads `<title>.md` with headings, bold and lists as Markdown.
- [ ] **Export → PDF** opens the print dialog with a clean, toolbar-free page. "Save as PDF" works.

## 10a. Version history
- [ ] As Alice, open *Welcome to Ajaia Docs* → **History** icon. A panel slides in from the right with versions grouped under *Today*, *Yesterday* and an older date; Alice and Bob avatars and *Edited / Created* labels show. The newest has a **Current version** tag.
- [ ] Hover a time → exact date/time tooltip. Refresh button reloads; Esc and a click outside the panel close it.
- [ ] Click the oldest version → read-only preview with "Viewing version from … by Alice Chen", *Title then: "Welcome (draft)"*, and the toolbar is disabled.
- [ ] **Back to current** returns to the live editor unchanged.
- [ ] Type a sentence, then open History immediately: the edit is listed (pending autosave flushed first). Keep typing within 2 minutes — still one new version, not many.
- [ ] Preview an older version → **Restore this version** → confirm. Content and title roll back, a success toast appears, a *Restored* entry tops the list, and the status does not flash *Saving…* again.
- [ ] As Bob (editor), edit the Welcome doc → a new version by Bob appears. As a viewer, History opens and previews work but there is **no Restore button**.
- [ ] At 375 px the panel is full-width, and choosing a version closes it to show the preview.

## 10. Delete
- [ ] As the owner, Delete shows the **Delete document?** confirmation. Cancel keeps the doc.
- [ ] Confirm removes it from the dashboard. Its URL now shows "Document not found".
- [ ] Bob no longer sees it under Shared with me.

## 11. Responsive & polish
- [ ] DevTools → 375 px (iPhone SE): dashboard cards stack, and the top bar and toolbar wrap or scroll without overflowing.
- [ ] The editor is readable and typeable on mobile width. The share modal fits the screen.
- [ ] 768 px (tablet) and ≥1280 px (desktop) layouts look intentional.
- [ ] Keyboard only: Tab reaches the toolbar, modal and buttons. Esc closes modals. Focus rings are visible.
- [ ] Deep link `/d/<id>` loads directly after a hard refresh (SPA fallback). An unknown path shows the 404 page.
- [ ] Console has no errors during the whole run.

---

### Issues found
| # | Section | Steps to reproduce | Expected | Actual |
|---|---|---|---|---|
| 1 | | | | |

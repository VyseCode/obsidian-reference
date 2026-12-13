# Mindvault — linked-note workspace (reference clone)

An independent reference implementation inspired by Obsidian's desktop app, built for learning. **Not affiliated with or endorsed by Obsidian.** All names, people, and data are fictional; no real logos or assets are used.

Mindvault is a calm, dark, purple-accented markdown vault: a left ribbon + file explorer, a center editor with live preview, wikilinks (`[[...]]`), backlinks, tags, daily notes, an interactive graph view, templates, and canvas boards — all backed by a modular-monolith Next.js 16 + MongoDB API.

- **Port:** 4010 · **Database:** `obsidian_ref` (`mongodb://127.0.0.1:27017/obsidian_ref`)
- **Stack:** Next.js 16.4.6 · React 19 · Tailwind CSS 4 · TypeScript strict · Mongoose 9 · Zod 4 · bcryptjs · jose JWT (httpOnly cookie)

## Features

### Core workflows
- **Auth** — register (auto-creates a first vault with default folders), login/logout with an httpOnly JWT session cookie, `GET /api/auth/me` returns `{user:null}` with 200 when signed out (never 401), change password (bcrypt cost 12).
- **Vaults** — create, switch, and delete vaults (deleting the last vault is blocked with 409; cascade-deletes notes/folders/templates/canvases). Foreign vaults return 404 (ownership hiding).
- **Folders & notes CRUD** — nested folders (create/rename/move/delete recursively with cycle guards), notes (create/rename/move/delete, duplicate titles in a vault → 409), collapsible file-explorer tree with active highlighting.
- **Markdown editor + live preview** — debounced autosave, word count + reading time in the status bar. The preview uses a small custom renderer that **escapes all HTML first** (headings, lists, checkboxes, code fences/spans, quotes, tables, bold/italic, safe http(s)/mailto links only — `javascript:` URLs are neutralized). No raw HTML injection.
- **Wikilinks** — `[[Note]]`, `[[Note|alias]]`, `[[Note#Heading]]`, and embeds `![[Note]]` (inline excerpt card). Resolved links navigate on click; unresolved links render red/dotted and clicking one creates the missing note.
- **Backlinks & outgoing links** — computed server-side per note (`GET /api/notes/:id/links`) with context excerpts; unresolved outgoing targets are listed and one-click creatable.
- **Tags** — `#tags` extracted on save (ignored inside code), stored denormalized on the note; tag pane with counts filters the explorer; clicking a tag chip in the editor filters too.
- **Search** — title + body search with escaped regex (`escapeRegex`, min 2 chars, clamped limit ≤50, offset pagination). Quick-search modal on Ctrl+K.
- **Daily notes** — date-based notes (`YYYY-MM-DD`) created idempotently in your configured daily folder (unique partial index + race-safe create).
- **Graph view** — server-computed nodes/edges with degree sizing; interactive SVG with physics-lite layout, drag nodes, click to focus a neighborhood, double-click to open, zoom controls, and tag filtering.
- **Templates** — gallery grouped by category; insert into a new note or append to the open note; `{{title}}` / `{{date}}` / `{{time}}` variables; full template CRUD.
- **Settings** — display name, bio, editor font size, default preview mode, daily-notes folder; change password.

### Creative enhancements (beyond the reference)
1. **Link-health panel** — vault-wide scan showing orphan notes (no inbound/outbound links), broken wikilinks, most-linked notes, and stale notes (untouched 30d+), with one-click navigation to any flagged note.
2. **Daily streak calendar** — month grid with a writing-streak counter (consecutive days ending today/yesterday); click any day to open or create its daily note.
3. **Canvas boards** — 2D spatial boards with note cards and text cards, draggable nodes, labeled edges, link-mode connecting, and debounced persistence.
4. **Graph tag filter + focus neighborhood** — filter the graph by tag and/or focus a single note's neighborhood (`GET /api/graph?tag=&focus=`).
5. **Quick capture** — Ctrl+Shift+N floating capture that appends a dated line to an `Inbox` note (created on first use).
6. **Reading stats** — live word count and estimated reading time in the editor status bar.

### Platform polish
- Ribbon rail, tabs with close buttons, outline panel (headings, click-to-scroll semantics), keyboard shortcuts (Ctrl+K search, Ctrl+N new note, Ctrl+Shift+G graph, Ctrl+Shift+N capture, Esc closes layers), toasts with `aria-live`, skeletons mirroring layout geometry, empty states with CTAs, responsive behavior (full 3-column ≥1024px, drawer sidebar <768px), `prefers-reduced-motion` support.
- Central `{ ok, data }` / `{ ok:false, error:{code,message} }` envelope; Mongoose 11000 → 409, CastError → 400, DB-down → 503; no stack/secret leakage.
- Inline SVG icon system (24px grid, `currentColor`) — no emoji as UI icons.

## Scalability notes
- **Modular monolith:** thin routes (validate → `requireSession` → service → envelope); services own business logic + authorization; repositories are the Mongoose models. No business rules in `route.ts`.
- **Indexes match queries:** `{vaultId, folderId, title}`, `{vaultId, tags}`, partial-unique `{vaultId, dailyDate}` for daily notes, text index on `{title, body}`, `{ownerId, createdAt}` for vault lists.
- **Lean + batched hydration:** every query uses `.lean()` + `.select()` projections + `.limit()`; link-graph computation loads the vault's notes once and resolves via in-memory maps (constant query count as the vault grows).
- **Clamped pagination:** server clamps `limit` (1–100) and `page` (1–10000); cursor helpers (`encodeCursor`/`decodeCursor`) included for feed-style endpoints.
- **Stateless auth:** JWT in an httpOnly cookie; no server-side session memory. Ownership checks in services return 404 for foreign resources (existence never leaks).
- **Realtime seam:** mutations `publish()` event-shaped payloads via `lib/events.ts` (currently a logged no-op) so an SSE/WebSocket gateway can fan out later without touching services or routes.
- **Env discipline:** `lib/env.ts` validates all vars with Zod at boot and fails fast.

## Setup
Prerequisites: Node 20+, a local MongoDB on `127.0.0.1:27017`.

```bash
npm install
cp .env.example .env.local   # adjust JWT_SECRET for anything beyond local dev
npm run seed                 # idempotent — safe to run twice
npm run dev                  # http://127.0.0.1:4010  (or: npm run build && npm run start)
```

## Environment

| Variable | Required | Example | Purpose |
|----------|----------|---------|---------|
| `MONGODB_URI` | yes | `mongodb://127.0.0.1:27017/obsidian_ref` | Mongo connection string (own `<slug>_ref` database) |
| `JWT_SECRET` | yes (≥32 chars) | `dev-only-secret-change-me-...` | HS256 signing secret for the session cookie |
| `PORT` | no (default 4010) | `4010` | Assigned port for this clone |

`.env.example` is committed; the real `.env.local` is git-ignored and must never be committed.

## Demo accounts

| Email | Password | Role | Suggested first action |
|-------|----------|------|------------------------|
| `ada@mindvault.example` | `Demo1234!` | Owner of the rich **Demo Vault** (28 notes) | Open *Welcome to Mindvault*, follow a wikilink, open the graph (Ctrl+Shift+G) |
| `grace@mindvault.example` | `Demo1234!` | Owner of a fresh empty vault | Create a note with `[[wikilinks]]` and `#tags`, watch backlinks appear |

Seeded counts (printed by `npm run seed`): **2 users · 2 vaults · 8 folders · 28 notes · 5 templates · 1 canvas**. The demo vault spans Projects / Journal / Research / People with interlinked wikilinks, tags (`#project/atlas`, `#daily`, …), daily notes for the past week, one deliberate orphan, deliberate broken links (for the health panel), and an "Atlas Launch Board" canvas.

## Checks

```bash
npm run lint && npm run typecheck && npm test && npm run build && npm run seed && npm run seed
PORT=4010 npm run start &   # then, in another shell:
BASE_URL=http://127.0.0.1:4010 npm run smoke
```

`npm test` runs 24 pure unit tests (Zod schemas, markdown rendering/extraction, pagination/cursor helpers). `npm run smoke` runs a 55-assertion HTTP cookie-jar matrix against the production build (auth, CRUD, backlinks, tags, search regex safety, daily notes + streak, graph, health panel, templates, canvas, ownership hiding, validation edges, no-leak assertions).

## API

All responses use the envelope `{ ok:true, data, meta? }` or `{ ok:false, error:{ code, message } }`. Auth = httpOnly `mindvault_session` cookie (except register/login/me/health).

| Method | Path | Auth | Summary |
|--------|------|------|---------|
| POST | `/api/auth/register` | no | Create account + first vault → 201 + cookie |
| POST | `/api/auth/login` | no | Sign in → cookie |
| POST | `/api/auth/logout` | cookie | Clear cookie |
| GET | `/api/auth/me` | optional | `{user}` or `{user:null}` (200 either way) |
| POST | `/api/auth/change-password` | yes | Verify current, set new (bcrypt) |
| GET/POST | `/api/vaults` | yes | List / create vault (201) |
| GET/DELETE | `/api/vaults/:id` | yes | Tree (folders+note summaries) / delete vault |
| POST | `/api/folders` | yes | Create folder (201) |
| PATCH/DELETE | `/api/folders/:id` | yes | Rename/move / recursive delete |
| POST | `/api/notes` | yes | Create note (201, tags extracted) |
| GET/PATCH/DELETE | `/api/notes/:id` | yes | Read / edit (title/body/folder) / delete |
| GET | `/api/notes/:id/links` | yes | Backlinks + outgoing + unresolved |
| GET | `/api/tags?vaultId=` | yes | Tag counts, sorted desc |
| GET | `/api/search?q=&vaultId=&limit=&page=` | yes | Escaped-regex title/body search |
| GET/POST/PUT | `/api/daily` | yes | Calendar+streak / open-or-create daily / quick capture |
| GET | `/api/graph?vaultId=&tag=&focus=` | yes | Nodes+edges with degree |
| GET | `/api/health-panel?vaultId=` | yes | Orphans, broken links, most-linked, stale |
| GET/POST | `/api/templates?vaultId=` | yes | List / create template |
| PATCH/DELETE | `/api/templates/:id` | yes | Edit / delete template |
| POST | `/api/templates/:id/use` | yes | Create note from template, or append |
| GET/POST | `/api/canvas?vaultId=` | yes | List / create board |
| GET/PATCH/DELETE | `/api/canvas/:id` | yes | Read / replace nodes+edges / delete |
| PATCH | `/api/settings` | yes | Profile + editor preferences |
| GET | `/api/health` | no | `{status:"ok", db:"connected"}` |

Error codes: 400 validation · 401 unauthenticated · 404 not found **or hidden by ownership** · 409 conflict (duplicate title/name/email, last-vault delete) · 503 database unavailable.

## Simulation boundary
Everything is real against local MongoDB: auth, CRUD, permissions, link-graph computation, search, streaks, canvas persistence. There are no fake external calls — no email, payments, storage, or realtime transports. The only seam is `lib/events.ts#publish()` (a logged no-op today) where a future SSE/WebSocket gateway would attach; the UI polls/refetches after mutations and does not depend on push.

## Known limitations
- No realtime collaboration or live sync between open tabs (refetch-on-mutation only).
- Search is regex-based over title/body (no ranking, no stemming); vaults are capped at 1,000 notes per graph/health scan.
- The markdown renderer is a conservative subset (no nested lists, no images, no footnotes); embeds show excerpts, not full transclusion.
- Graph physics is a lightweight client-side simulation (no clustering/labels collision handling).
- Single-user vaults only — no sharing, roles, or invites.
- Folder/note drag-and-drop is via menus, not HTML5 drag.

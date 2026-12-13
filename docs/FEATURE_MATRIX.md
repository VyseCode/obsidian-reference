# Mindvault — Feature Matrix

Brand: **Mindvault** (fictional). Inspired by Obsidian's desktop app; not affiliated.
Port 4010 · DB `obsidian_ref`. Tiers: 0 core loop · 1 completeness · 2 depth · 3 polish.
Status: `[x]` verified, `[ ]` pending.

## Core workflows (Tier 0/1)

| # | Feature | Actor | Workflow | Data/API | UI surface | Edge cases | Tier | Status |
|---|---------|-------|----------|----------|------------|------------|------|--------|
| 1 | Register | guest | form → 201 + cookie → vault auto-created | POST /api/auth/register | Auth screen | dup email 409, weak pw 400 | 0 | [x] |
| 2 | Login / logout | user | credentials → httpOnly JWT cookie; logout clears | POST /api/auth/login, /logout | Auth screen, user menu | wrong pw 401, tampered token 401 | 0 | [x] |
| 3 | Session boot | user | GET /me returns {user:null} 200 when anon | GET /api/auth/me | app shell | never 401 | 0 | [x] |
| 4 | Create vault | user | name → vault with default folders | POST /api/vaults | Vault switcher modal | empty name 400 | 0 | [x] |
| 5 | Switch vault | user | pick vault → tree/graph/tags reload | GET /api/vaults/:id/tree | vault switcher | foreign vault 404 | 0 | [x] |
| 6 | Delete vault | owner | confirm → cascade notes/folders/templates/canvas | DELETE /api/vaults/:id | vault switcher | last vault blocked 409 | 1 | [x] |
| 7 | Folder CRUD | user | create/rename/delete (recursive) | POST/PATCH/DELETE /api/folders[/:id] | file explorer | dup name 409, cycle guard | 0 | [x] |
| 8 | Note CRUD | user | create in folder/root, edit title/body, delete | POST/PATCH/DELETE /api/notes[/:id] | explorer + editor | dup title in vault 409 | 0 | [x] |
| 9 | Move note/folder | user | drag or menu → new parent | PATCH parentId | explorer context menu | move into own child 400 | 1 | [x] |
| 10 | Markdown editor | user | textarea edit, autosave debounce, word count | PATCH /api/notes/:id | center editor | empty body ok | 0 | [x] |
| 11 | Live preview render | user | safe renderer: headings/lists/code/checkbox/bold/italic/links/quotes | client renderMarkdown | preview pane | raw HTML escaped | 0 | [x] |
| 12 | Wikilinks [[..]] | user | parse, click navigates, unresolved styled red | link graph service | editor preview | alias `[[x\|y]]`, heading `[[x#h]]` | 0 | [x] |
| 13 | Embeds ![[..]] | user | embed note excerpt inline | renderer | preview | missing target placeholder | 1 | [x] |
| 14 | Backlinks panel | user | server-computed inbound links with context snippet | GET /api/notes/:id/links | right panel | self-links excluded | 0 | [x] |
| 15 | Outgoing links panel | user | resolved + unresolved outgoing list | same endpoint | right panel | broken shown red | 0 | [x] |
| 16 | Tags extract | system | #tag tokens parsed on save, stored denormalized | note.tags | editor header chips | # in code ignored | 0 | [x] |
| 17 | Tag pane + filter | user | tag list w/ counts, click filters explorer | GET /api/tags | right panel / explorer filter | unknown tag → [] | 1 | [x] |
| 18 | Search | user | title+body regex (escaped), min 2 chars, ≤50 | GET /api/search?q= | quick search modal (Ctrl+K) | `.*` literal, no crash | 0 | [x] |
| 19 | Daily notes | user | open/create today's note `YYYY-MM-DD` in Journal | POST /api/daily | ribbon calendar btn | idempotent same-day | 0 | [x] |
| 20 | Graph view data | user | nodes=notes, edges=wikilinks, degree sizes | GET /api/graph?vaultId&tag= | graph pane | empty vault → empty graph | 0 | [x] |
| 21 | Graph interactive | user | SVG physics-lite, drag nodes, click opens, tag filter, zoom | client layout | graph pane | reduced-motion static | 1 | [x] |
| 22 | Templates gallery | user | list templates, one-click insert into new/existing note | GET /api/templates, POST /:id/use | template modal | foreign template 404 | 1 | [x] |
| 23 | Template CRUD | user | create/edit/delete own templates | POST/PATCH/DELETE /api/templates | templates pane | dup name 409 | 2 | [x] |
| 24 | Settings profile | user | display name, bio | PATCH /api/settings | settings modal | empty name 400 | 1 | [x] |
| 25 | Editor preferences | user | font size, preview default, daily folder (simulated prefs persisted) | PATCH /api/settings | settings modal | clamped values | 2 | [x] |
| 26 | Change password | user | current + new (bcrypt) | POST /api/auth/change-password | settings modal | wrong current 401 | 1 | [x] |
| 27 | File explorer tree | user | folders collapsible, notes nested, active highlight | GET tree endpoint | left sidebar | deep nesting ok | 0 | [x] |
| 28 | Ribbon rail | user | files/search/graph/daily/templates/canvas/settings icons | client | far-left rail | tooltips | 0 | [x] |
| 29 | Tabs | user | open notes as tabs, close, dirty dot | client state | editor header | close active → neighbor | 1 | [x] |
| 30 | Outline panel | user | headings of active note, click scrolls | client parse | right panel | no headings → empty state | 2 | [x] |

## Creative enhancements (beyond the reference)

| # | Feature | Actor | Workflow | Data/API | UI surface | Edge cases | Tier | Status |
|---|---------|-------|----------|----------|------------|------------|------|--------|
| 31 | Link-health panel ★ | user | orphans, broken wikilinks, most-linked, stale notes | GET /api/health-panel | right panel tab / ribbon | empty vault zeros | 2 | [x] |
| 32 | Daily streak calendar ★ | user | month grid, streak count, click day opens note | GET /api/daily?month= | daily modal | future days disabled | 2 | [x] |
| 33 | Canvas board ★ | user | 2D board: note/text nodes + edges, drag, add/delete, link nodes | /api/canvas CRUD | canvas pane | orphan edges pruned | 2 | [x] |
| 34 | Graph tag filter + focus ★ | user | filter graph by tag, focus neighborhood of a note | GET /api/graph?tag= | graph pane controls | unknown tag → empty | 2 | [x] |
| 35 | Quick capture ★ | user | Ctrl+Shift+N floating capture → appends to inbox note | POST /api/daily/capture | modal | creates Inbox note if absent | 3 | [x] |
| 36 | Reading stats ★ | user | words, reading time, link counts in editor footer | client compute | editor status bar | empty note zeros | 3 | [x] |

## Secondary / platform polish

| # | Feature | Actor | Workflow | Data/API | UI surface | Edge cases | Tier | Status |
|---|---------|-------|----------|----------|------------|------------|------|--------|
| 37 | Health endpoint | ops | GET /api/health → {ok, db} | GET /api/health | — | DB down → 503 | 0 | [x] |
| 38 | Error envelope | all | {error:{code,message}} everywhere, no leaks | lib/api.ts | toasts | 11000→409, CastError→400 | 0 | [x] |
| 39 | Ownership hiding | user | foreign vault/note/folder → 404 not 403 | services | — | cross-user probes | 0 | [x] |
| 40 | Pagination clamp | user | limit clamp 1..100, page clamp | lib/pagination.ts | search/tags lists | limit=9999 clamped | 1 | [x] |
| 41 | Keyboard shortcuts | user | Ctrl+K search, Ctrl+N note, Ctrl+Shift+G graph, Esc closes | client | help modal (?) | ignore in inputs | 3 | [x] |
| 42 | Toasts | user | success/error feedback, aria-live | ui/Toast | bottom-right | auto-dismiss | 3 | [x] |
| 43 | Skeletons/empty states | user | loading mirrors layout; empty explorer CTA | ui/Skeleton, EmptyState | panels | — | 3 | [x] |
| 44 | Responsive | user | ≥1024 full; 768–1023 icon rail; <768 single pane + drawer | CSS tokens | app shell | no h-scroll | 2 | [x] |
| 45 | Seed idempotence | ops | seedKey upserts; run twice = no-op | scripts/seed.ts | — | DB guard `_ref` | 0 | [x] |
| 46 | Unit tests | dev | schemas, markdown, link/tag extraction, pagination, permissions | tests/*.test.ts | — | deterministic | 0 | [x] |
| 47 | HTTP smoke | dev | cookie-jar matrix vs prod build on 4010 | scripts/smoke.mjs | — | exit≠0 on fail | 0 | [x] |
| 48 | Demo vault seed | user | 25+ interlinked notes, folders, tags, dailies, templates, canvas | seed | first load | counts printed | 0 | [x] |

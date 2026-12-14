import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { connectDB } from "../src/lib/db";
import { User, Vault, Folder, Note, NoteRevision, Template, Canvas } from "../src/lib/models";
import { extractTags } from "../src/lib/markdown";

const DEMO_PASSWORD = "Demo1234!";

function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rand = mulberry32(42);

function daysAgo(n: number): Date {
  const d = new Date();
  d.setDate(d.getDate() - n);
  d.setHours(9 + Math.floor(rand() * 8), Math.floor(rand() * 60), 0, 0);
  return d;
}

function dateKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

async function upsert(model: mongoose.Model<Record<string, unknown>>, seedKey: string, doc: Record<string, unknown>) {
  await model.updateOne({ seedKey }, { $setOnInsert: { ...doc, seedKey } }, { upsert: true });
  const found = await model.findOne({ seedKey }).select("_id").lean();
  return found!._id as mongoose.Types.ObjectId;
}

type NoteSeed = {
  key: string;
  folder: string | null;
  title: string;
  body: string;
  daysAgo: number;
  dailyDate?: string;
};

const NOTES: NoteSeed[] = [
  {
    key: "welcome",
    folder: null,
    title: "Welcome to Mindvault",
    daysAgo: 21,
    body: `# Welcome to Mindvault

Mindvault is a **linked-note workspace**. Notes connect with [[Wikilinks]] so ideas compound instead of scattering across folders.

## Start here

- Read [[Getting Started with Linking]]
- Browse the [[Project Atlas Overview]] to see a real project vault in miniature
- Check [[Meeting Notes 2026-12-10]] for how meetings are captured
- Skim [[Reading List]] and add your own next read

> A vault is just a folder of markdown files that know about each other.

#meta #guide
`,
  },
  {
    key: "getting-started",
    folder: "Research",
    title: "Getting Started with Linking",
    daysAgo: 20,
    body: `# Getting Started with Linking

Linking is the core mechanic. Type \`[[Note Title]]\` anywhere and Mindvault resolves it against your vault.

## Why it works

- **Backlinks** show every note that mentions the current one — see the right panel.
- **Unresolved links** appear in red; click one to create the missing note.
- **Embeds** with \`![[Note]]\` pull a live excerpt into the page.

Related: [[Welcome to Mindvault]], [[Zettelkasten Method]], [[Graph View Tips]].

#meta #guide #linking
`,
  },
  {
    key: "zettelkasten",
    folder: "Research",
    title: "Zettelkasten Method",
    daysAgo: 18,
    body: `# Zettelkasten Method

A slip-box system for thinking: one idea per note, linked densely, reviewed often.

## Principles

1. **Atomic notes** — one idea per note, like [[Atomic Notes]].
2. **Emergent structure** — folders matter less than links; see [[Graph View Tips]].
3. **Write for your future self** — context first, conclusions second.

## In this vault

- [[Project Atlas Overview]] uses atomic project notes.
- [[Daily Note Template]] keeps the journal atomic too.

#research #method #linking
`,
  },
  {
    key: "atomic-notes",
    folder: "Research",
    title: "Atomic Notes",
    daysAgo: 17,
    body: `# Atomic Notes

An atomic note holds exactly one idea, stated in its title.

## Example

> "A note title should be a claim, not a topic."

Compare [[Zettelkasten Method]] and [[Writing Titles That Link Well]].

#research #method
`,
  },
  {
    key: "writing-titles",
    folder: "Research",
    title: "Writing Titles That Link Well",
    daysAgo: 16,
    body: `# Writing Titles That Link Well

Titles are addresses. Good titles are:

- **Specific** — [[Project Atlas Overview]] beats "Project".
- **Stable** — renaming breaks links, so choose carefully.
- **Sayable** — you should be able to type it from memory.

See also [[Atomic Notes]].

#research #writing
`,
  },
  {
    key: "graph-tips",
    folder: "Research",
    title: "Graph View Tips",
    daysAgo: 15,
    body: `# Graph View Tips

Open the graph from the ribbon (or Ctrl+Shift+G).

## Moves

- **Drag** a node to rearrange the constellation.
- **Click** a node to focus its neighborhood.
- **Double-click** to open the note.
- **Filter by tag** to see one theme at a time — try #project/atlas.

Hubs like [[Welcome to Mindvault]] and [[Project Atlas Overview]] hold the graph together.

#guide #linking
`,
  },
  {
    key: "atlas-overview",
    folder: "Projects",
    title: "Project Atlas Overview",
    daysAgo: 14,
    body: `# Project Atlas Overview

**Atlas** is our fictional mapping platform for field researchers. This note is the hub.

## Workstreams

- [[Atlas Roadmap Q1]]
- [[Atlas Data Model]]
- [[Atlas Launch Checklist]]

## People

- [[Maya Chen]] — product lead
- [[Jonas Weber]] — data engineering
- [[Priya Nair]] — design

## Status

Weekly syncs land in [[Meeting Notes 2026-12-10]]. Decisions get their own notes, e.g. [[Decision Use Postgres]].

#project/atlas #active
`,
  },
  {
    key: "atlas-roadmap",
    folder: "Projects",
    title: "Atlas Roadmap Q1",
    daysAgo: 12,
    body: `# Atlas Roadmap Q1

## Milestones

- [x] Offline tile cache spike
- [x] [[Atlas Data Model]] v1 draft
- [ ] Public beta with 25 field teams
- [ ] [[Atlas Launch Checklist]] dry run

## Risks

- Sync conflicts on flaky networks — see [[Offline Sync Strategy]].
- Scope creep from [[Maya Chen]]'s wishlist.

#project/atlas #planning
`,
  },
  {
    key: "atlas-data-model",
    folder: "Projects",
    title: "Atlas Data Model",
    daysAgo: 11,
    body: `# Atlas Data Model

Core entities: **Place**, **Observation**, **Team**.

## Place

\`\`\`
id, name, lat, lng, kind, created_by
\`\`\`

## Decisions

- Geospatial queries follow [[Decision Use Postgres]].
- Every observation links back to a [[Meeting Notes 2026-12-10]] action item.

#project/atlas #engineering
`,
  },
  {
    key: "atlas-launch",
    folder: "Projects",
    title: "Atlas Launch Checklist",
    daysAgo: 9,
    body: `# Atlas Launch Checklist

- [ ] Freeze [[Atlas Data Model]]
- [ ] Beta invites to field teams
- [ ] Support runbook reviewed by [[Jonas Weber]]
- [ ] Announcement draft in [[Reading List]] style guide

#project/atlas #planning
`,
  },
  {
    key: "offline-sync",
    folder: "Projects",
    title: "Offline Sync Strategy",
    daysAgo: 8,
    body: `# Offline Sync Strategy

Field teams lose signal constantly. The sync strategy:

1. Local-first writes with vector clocks.
2. Last-writer-wins per field, merged server-side.
3. Conflicts surface in [[Meeting Notes 2026-12-10]] review.

Feeds [[Atlas Roadmap Q1]] risk mitigation.

#project/atlas #engineering
`,
  },
  {
    key: "decision-postgres",
    folder: "Projects",
    title: "Decision Use Postgres",
    daysAgo: 13,
    body: `# Decision Use Postgres

**Decision:** Atlas stores geospatial data in Postgres with PostGIS.

## Why

- One database for [[Atlas Data Model]] entities and geo queries.
- Team already knows it; [[Jonas Weber]] owns the migration.

## Trade-offs

- Vertical scaling ceiling — revisit at 10× teams.

#project/atlas #decision
`,
  },
  {
    key: "meeting-1210",
    folder: "Projects",
    title: "Meeting Notes 2026-12-10",
    daysAgo: 4,
    body: `# Meeting Notes 2026-12-10

Attendees: [[Maya Chen]], [[Jonas Weber]], [[Priya Nair]]

## Decisions

- Ship offline cache behind a flag (see [[Offline Sync Strategy]]).
- [[Atlas Data Model]] freezes Friday.

## Actions

- [ ] [[Jonas Weber]] — PostGIS migration plan
- [ ] [[Priya Nair]] — empty-state illustrations
- [ ] [[Maya Chen]] — beta invite list

#meeting #project/atlas
`,
  },
  {
    key: "maya",
    folder: "People",
    title: "Maya Chen",
    daysAgo: 10,
    body: `# Maya Chen

Product lead for [[Project Atlas Overview]].

## Working with Maya

- Prefers async updates in [[Meeting Notes 2026-12-10]] threads.
- Reviews roadmap notes every Monday — see [[Atlas Roadmap Q1]].

#person #project/atlas
`,
  },
  {
    key: "jonas",
    folder: "People",
    title: "Jonas Weber",
    daysAgo: 10,
    body: `# Jonas Weber

Data engineering. Owns [[Atlas Data Model]] and the [[Decision Use Postgres]] migration.

## Notes

- Syncs with [[Maya Chen]] on Thursdays.
- Wrote the first [[Offline Sync Strategy]] draft.

#person #project/atlas
`,
  },
  {
    key: "priya",
    folder: "People",
    title: "Priya Nair",
    daysAgo: 9,
    body: `# Priya Nair

Design lead. Shapes the [[Atlas Launch Checklist]] experience and empty states.

## Threads

- Pairs with [[Maya Chen]] on beta onboarding.
- Keeps the [[Reading List]] design section current.

#person #project/atlas
`,
  },
  {
    key: "reading-list",
    folder: "Research",
    title: "Reading List",
    daysAgo: 6,
    body: `# Reading List

## To read

- *How to Take Smart Notes* — the [[Zettelkasten Method]] source text.
- Field notes on local-first software.

## Reading

- [[Graph View Tips]] inspired a rewrite of my linking habits.

## Done

- [[Atomic Notes]] essay — quoted in [[Writing Titles That Link Well]].

#reading #research
`,
  },
  {
    key: "journal-template-note",
    folder: "Journal",
    title: "Journaling Practice",
    daysAgo: 7,
    body: `# Journaling Practice

Daily notes are the heartbeat of this vault. Each morning:

1. Open today's note from the calendar ribbon.
2. Write three lines of focus.
3. Link one idea to an evergreen note like [[Zettelkasten Method]].

The streak calendar rewards showing up, not writing perfectly.

#journal #habits
`,
  },
  {
    key: "inbox-note",
    folder: null,
    title: "Inbox",
    daysAgo: 5,
    body: `# Inbox

- [2026-12-08] Idea: link health panel for orphan notes
- [2026-12-09] Ask [[Jonas Weber]] about PostGIS indexes
- [2026-12-11] Capture stray thoughts here with Ctrl+Shift+N

#inbox
`,
  },
  {
    key: "orphan-draft",
    folder: "Projects",
    title: "Untitled Launch Ideas",
    daysAgo: 45,
    body: `# Untitled Launch Ideas

Loose thoughts that never got linked anywhere. The link-health panel flags this note as an orphan — exactly the kind of cleanup it exists for.

Maybe fold into [[Atlas Launch Checklist]] someday.

#draft
`,
  },
  {
    key: "broken-links-demo",
    folder: "Research",
    title: "Research Scratchpad",
    daysAgo: 3,
    body: `# Research Scratchpad

Scratch space. Some links here are intentionally unresolved so the health panel has something to show:

- [[Nonexistent Topic Alpha]]
- [[Nonexistent Topic Beta]]

Real threads: [[Reading List]], [[Zettelkasten Method]].

#research #scratch
`,
  },
];

const DAILY_BODIES: Record<number, string> = {
  6: `# {pretty}\n\n## Focus\n\n- Draft the [[Atlas Roadmap Q1]] update\n\n## Notes\n\nMorning pages. The [[Journaling Practice]] routine is sticking.\n\n## Gratitude\n\n- Quiet coffee, loud ideas.\n\n#daily\n`,
  5: `# {pretty}\n\n## Focus\n\n- Review [[Atlas Data Model]] with [[Jonas Weber]]\n\n## Notes\n\nPostGIS indexes are faster than expected. See [[Decision Use Postgres]].\n\n#daily\n`,
  4: `# {pretty}\n\n## Focus\n\n- [[Meeting Notes 2026-12-10]] prep\n\n## Notes\n\nCaptured two ideas into [[Inbox]] via quick capture.\n\n#daily\n`,
  3: `# {pretty}\n\n## Focus\n\n- Ship the offline cache spike\n\n## Notes\n\n[[Offline Sync Strategy]] held up in tunnel tests.\n\n#daily\n`,
  2: `# {pretty}\n\n## Focus\n\n- Read one chapter of the [[Reading List]]\n\n## Notes\n\nAtomic notes are paying off — [[Atomic Notes]] everywhere.\n\n#daily\n`,
  1: `# {pretty}\n\n## Focus\n\n- Weekly review with [[Maya Chen]]\n\n## Notes\n\nGraph is looking healthy; check the health panel.\n\n#daily\n`,
  0: `# {pretty}\n\n## Focus\n\n- \n\n## Notes\n\n\n\n## Gratitude\n\n- \n\n#daily\n`,
};

async function main() {
  const uri = process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/obsidian_ref";
  const dbName = uri.split("/").pop()?.split("?")[0] ?? "";
  if (!dbName.endsWith("_ref") || process.env.NODE_ENV === "production") {
    throw new Error(`Refusing to seed unexpected database: ${dbName}`);
  }
  await connectDB();
  console.log(`[seed] database: ${dbName}`);

  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 12);

  const adaId = await upsert(User as never, "user:ada", {
    email: "ada@mindvault.example",
    passwordHash,
    displayName: "Ada Lovelace",
    bio: "Demo vault owner. Writes about linking, maps, and calm software.",
    editorFontSize: 16,
    defaultPreview: true,
    dailyFolder: "Journal",
  });
  const graceId = await upsert(User as never, "user:grace", {
    email: "grace@mindvault.example",
    passwordHash,
    displayName: "Grace Hopper",
    bio: "Second demo account — a fresh, empty vault to explore from scratch.",
    editorFontSize: 15,
    defaultPreview: false,
    dailyFolder: "Journal",
  });

  const vaultId = await upsert(Vault as never, "vault:demo", { ownerId: adaId, name: "Demo Vault" });
  const graceVaultId = await upsert(Vault as never, "vault:grace", { ownerId: graceId, name: "Grace's Vault" });

  const folderIds = new Map<string, mongoose.Types.ObjectId>();
  for (const name of ["Projects", "Journal", "Research", "People"]) {
    folderIds.set(name, await upsert(Folder as never, `folder:demo:${name.toLowerCase()}`, {
      vaultId,
      ownerId: adaId,
      parentId: null,
      name,
    }));
  }
  // Grace's default folders (mirrors createVault defaults)
  for (const name of ["Journal", "Projects", "Research", "People"]) {
    await upsert(Folder as never, `folder:grace:${name.toLowerCase()}`, {
      vaultId: graceVaultId,
      ownerId: graceId,
      parentId: null,
      name,
    });
  }

  const noteIds = new Map<string, mongoose.Types.ObjectId>();
  for (const n of NOTES) {
    const id = await upsert(Note as never, `note:demo:${n.key}`, {
      vaultId,
      ownerId: adaId,
      folderId: n.folder ? folderIds.get(n.folder) ?? null : null,
      title: n.title,
      body: n.body,
      tags: extractTags(n.body),
      isDaily: false,
      dailyDate: null,
    });
    noteIds.set(n.key, id);
    // backdate for realistic freshness (only matters on first insert; harmless on re-run)
    await Note.updateOne({ _id: id }, { $set: { createdAt: daysAgo(n.daysAgo), updatedAt: daysAgo(Math.max(0, n.daysAgo - 2)) } });
  }

  // daily notes for the past week (6..0 days ago)
  for (let ago = 6; ago >= 0; ago--) {
    const d = daysAgo(ago);
    const key = dateKey(d);
    const pretty = d.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" });
    const body = (DAILY_BODIES[ago] ?? DAILY_BODIES[0]).replace("{pretty}", pretty);
    const id = await upsert(Note as never, `note:demo:daily:${key}`, {
      vaultId,
      ownerId: adaId,
      folderId: folderIds.get("Journal") ?? null,
      title: key,
      body,
      tags: extractTags(body),
      isDaily: true,
      dailyDate: key,
    });
    await Note.updateOne({ _id: id }, { $set: { createdAt: d, updatedAt: d } });
  }

  const templates: { key: string; name: string; category: string; body: string }[] = [
    {
      key: "meeting",
      name: "Meeting Notes",
      category: "Meetings",
      body: `# Meeting — {{title}}\n\nDate: {{date}} · {{time}}\n\nAttendees: \n\n## Agenda\n\n- \n\n## Decisions\n\n- \n\n## Actions\n\n- [ ] \n\n#meeting\n`,
    },
    {
      key: "journal",
      name: "Daily Journal",
      category: "Journal",
      body: `# {{date}}\n\n## Focus\n\n- \n\n## Notes\n\n\n\n## Gratitude\n\n- \n\n#daily\n`,
    },
    {
      key: "project",
      name: "Project Kickoff",
      category: "Projects",
      body: `# {{title}}\n\n## Why\n\n\n\n## Scope\n\n- \n\n## Milestones\n\n- [ ] \n\n## People\n\n- \n\n#project\n`,
    },
    {
      key: "book",
      name: "Book Notes",
      category: "Reading",
      body: `# {{title}}\n\nAuthor: \n\n## One-line summary\n\n\n\n## Key ideas\n\n- \n\n## Quotes\n\n> \n\n#reading\n`,
    },
    {
      key: "weekly",
      name: "Weekly Review",
      category: "Journal",
      body: `# Weekly Review — {{date}}\n\n## Wins\n\n- \n\n## Lessons\n\n- \n\n## Next week\n\n- [ ] \n\n#review\n`,
    },
  ];
  for (const t of templates) {
    await upsert(Template as never, `template:demo:${t.key}`, {
      vaultId,
      ownerId: adaId,
      name: t.name,
      category: t.category,
      body: t.body,
    });
  }

  // canvas board linking the Atlas hub notes
  const atlas = noteIds.get("atlas-overview")!;
  const roadmap = noteIds.get("atlas-roadmap")!;
  const dataModel = noteIds.get("atlas-data-model")!;
  const launch = noteIds.get("atlas-launch")!;
  const sync = noteIds.get("offline-sync")!;
  const decision = noteIds.get("decision-postgres")!;
  const nodes = [
    { _id: new mongoose.Types.ObjectId("64b64c000000000000000a01"), kind: "note", noteId: atlas, text: "", x: 320, y: 40, w: 240, h: 110 },
    { _id: new mongoose.Types.ObjectId("64b64c000000000000000a02"), kind: "note", noteId: roadmap, text: "", x: 60, y: 220, w: 240, h: 110 },
    { _id: new mongoose.Types.ObjectId("64b64c000000000000000a03"), kind: "note", noteId: dataModel, text: "", x: 320, y: 220, w: 240, h: 110 },
    { _id: new mongoose.Types.ObjectId("64b64c000000000000000a04"), kind: "note", noteId: launch, text: "", x: 580, y: 220, w: 240, h: 110 },
    { _id: new mongoose.Types.ObjectId("64b64c000000000000000a05"), kind: "note", noteId: sync, text: "", x: 60, y: 400, w: 240, h: 110 },
    { _id: new mongoose.Types.ObjectId("64b64c000000000000000a06"), kind: "note", noteId: decision, text: "", x: 320, y: 400, w: 240, h: 110 },
    { _id: new mongoose.Types.ObjectId("64b64c000000000000000a07"), kind: "text", noteId: null, text: "Beta invites go out once the checklist is green.", x: 580, y: 400, w: 240, h: 110 },
  ];
  const edges = [
    { fromNodeId: "64b64c000000000000000a01", toNodeId: "64b64c000000000000000a02", label: "plans" },
    { fromNodeId: "64b64c000000000000000a01", toNodeId: "64b64c000000000000000a03", label: "specs" },
    { fromNodeId: "64b64c000000000000000a01", toNodeId: "64b64c000000000000000a04", label: "ships" },
    { fromNodeId: "64b64c000000000000000a02", toNodeId: "64b64c000000000000000a05", label: "risk" },
    { fromNodeId: "64b64c000000000000000a03", toNodeId: "64b64c000000000000000a06", label: "uses" },
    { fromNodeId: "64b64c000000000000000a04", toNodeId: "64b64c000000000000000a07", label: "then" },
  ];
  await upsert(Canvas as never, "canvas:demo:atlas", {
    vaultId,
    ownerId: adaId,
    name: "Atlas Launch Board",
    nodes,
    edges,
  });

  // demo revision history for the Atlas hub note (idempotent via seedKey)
  const atlasId = noteIds.get("atlas-overview")!;
  const demoRevisions = [
    {
      key: "atlas-v1",
      title: "Project Atlas Overview",
      body: "# Project Atlas Overview\n\nEarly sketch of the Atlas hub note.\n\n## Workstreams\n\n- [[Atlas Roadmap Q1]]\n\n#project/atlas\n",
      source: "edit" as const,
      daysAgo: 13,
    },
    {
      key: "atlas-v2",
      title: "Project Atlas Overview",
      body: "# Project Atlas Overview\n\n**Atlas** is our fictional mapping platform for field researchers. This note is the hub.\n\n## Workstreams\n\n- [[Atlas Roadmap Q1]]\n- [[Atlas Data Model]]\n\n#project/atlas #active\n",
      source: "edit" as const,
      daysAgo: 6,
    },
  ];
  for (const r of demoRevisions) {
    const rid = await upsert(NoteRevision as never, `revision:demo:${r.key}`, {
      noteId: atlasId,
      vaultId,
      ownerId: adaId,
      title: r.title,
      body: r.body,
      tags: extractTags(r.body),
      source: r.source,
    });
    await NoteRevision.updateOne({ _id: rid }, { $set: { createdAt: daysAgo(r.daysAgo), updatedAt: daysAgo(r.daysAgo) } });
  }

  const counts = {
    users: await User.countDocuments({ seedKey: { $exists: true } }),
    vaults: await Vault.countDocuments({ seedKey: { $exists: true } }),
    folders: await Folder.countDocuments({ seedKey: { $exists: true } }),
    notes: await Note.countDocuments({ seedKey: { $exists: true } }),
    templates: await Template.countDocuments({ seedKey: { $exists: true } }),
    canvases: await Canvas.countDocuments({ seedKey: { $exists: true } }),
    revisions: await NoteRevision.countDocuments({ seedKey: { $exists: true } }),
  };
  console.log("[seed] counts:", counts);
  console.log("[seed] demo accounts:");
  console.log("  ada@mindvault.example / Demo1234!  (Demo Vault — rich seeded vault)");
  console.log("  grace@mindvault.example / Demo1234!  (fresh empty vault)");

  await mongoose.disconnect();
}

main().catch((err) => {
  console.error("[seed] failed:", err);
  process.exit(1);
});

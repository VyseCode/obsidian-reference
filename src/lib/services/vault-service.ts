import { connectDB } from "@/lib/db";
import { Vault, Folder, Note, NoteRevision, Template, Canvas } from "@/lib/models";
import { ApiError, notFound } from "@/lib/api";
import { publish } from "@/lib/events";
import { oid, iso } from "@/lib/serialize";
import { extractTags, extractWikilinks, excerptOf } from "@/lib/markdown";
import { escapeRegex } from "@/lib/pagination";

export type VaultDTO = { id: string; name: string; createdAt: string; updatedAt: string };
export type FolderDTO = {
  id: string;
  vaultId: string;
  parentId: string | null;
  name: string;
  createdAt: string;
  updatedAt: string;
};
export type NoteDTO = {
  id: string;
  vaultId: string;
  folderId: string | null;
  title: string;
  body: string;
  tags: string[];
  isDaily: boolean;
  dailyDate: string | null;
  createdAt: string;
  updatedAt: string;
};
export type NoteSummaryDTO = {
  id: string;
  vaultId: string;
  folderId: string | null;
  title: string;
  tags: string[];
  isDaily: boolean;
  dailyDate: string | null;
  excerpt: string;
  updatedAt: string;
};

function toVault(doc: Record<string, unknown>): VaultDTO {
  return {
    id: oid(doc._id),
    name: String(doc.name ?? ""),
    createdAt: doc.createdAt ? iso(doc.createdAt) : "",
    updatedAt: doc.updatedAt ? iso(doc.updatedAt) : "",
  };
}

function toFolder(doc: Record<string, unknown>): FolderDTO {
  return {
    id: oid(doc._id),
    vaultId: oid(doc.vaultId),
    parentId: doc.parentId ? oid(doc.parentId) : null,
    name: String(doc.name ?? ""),
    createdAt: doc.createdAt ? iso(doc.createdAt) : "",
    updatedAt: doc.updatedAt ? iso(doc.updatedAt) : "",
  };
}

function toNote(doc: Record<string, unknown>): NoteDTO {
  return {
    id: oid(doc._id),
    vaultId: oid(doc.vaultId),
    folderId: doc.folderId ? oid(doc.folderId) : null,
    title: String(doc.title ?? ""),
    body: String(doc.body ?? ""),
    tags: Array.isArray(doc.tags) ? (doc.tags as string[]) : [],
    isDaily: Boolean(doc.isDaily),
    dailyDate: doc.dailyDate ? String(doc.dailyDate) : null,
    createdAt: doc.createdAt ? iso(doc.createdAt) : "",
    updatedAt: doc.updatedAt ? iso(doc.updatedAt) : "",
  };
}

function toSummary(doc: Record<string, unknown>): NoteSummaryDTO {
  return {
    id: oid(doc._id),
    vaultId: oid(doc.vaultId),
    folderId: doc.folderId ? oid(doc.folderId) : null,
    title: String(doc.title ?? ""),
    tags: Array.isArray(doc.tags) ? (doc.tags as string[]) : [],
    isDaily: Boolean(doc.isDaily),
    dailyDate: doc.dailyDate ? String(doc.dailyDate) : null,
    excerpt: excerptOf(String(doc.body ?? "")),
    updatedAt: doc.updatedAt ? iso(doc.updatedAt) : "",
  };
}

export async function requireVault(userId: string, vaultId: string): Promise<Record<string, unknown>> {
  await connectDB();
  const vault = await Vault.findOne({ _id: vaultId, ownerId: userId }).lean();
  if (!vault) throw notFound("Vault not found.");
  return vault as Record<string, unknown>;
}

export async function listVaults(userId: string): Promise<VaultDTO[]> {
  await connectDB();
  const docs = await Vault.find({ ownerId: userId })
    .select("name createdAt updatedAt")
    .sort({ createdAt: 1 })
    .limit(100)
    .lean();
  return docs.map((d) => toVault(d as Record<string, unknown>));
}

export async function createVault(userId: string, name: string): Promise<VaultDTO> {
  await connectDB();
  const vault = await Vault.create({ ownerId: userId, name });
  // default folders, like a fresh Obsidian vault
  await Folder.create([
    { vaultId: vault._id, ownerId: userId, name: "Journal" },
    { vaultId: vault._id, ownerId: userId, name: "Projects" },
    { vaultId: vault._id, ownerId: userId, name: "Research" },
    { vaultId: vault._id, ownerId: userId, name: "People" },
  ]);
  publish({ type: "vault.created", entity: "vault", entityId: oid(vault._id), vaultId: oid(vault._id), actorId: userId });
  return toVault(vault.toObject() as Record<string, unknown>);
}

export async function deleteVault(userId: string, vaultId: string): Promise<void> {
  await connectDB();
  const vault = await Vault.findOne({ _id: vaultId, ownerId: userId }).select("_id").lean();
  if (!vault) throw notFound("Vault not found.");
  const count = await Vault.countDocuments({ ownerId: userId });
  if (count <= 1) throw new ApiError("You cannot delete your only vault.", 409, "conflict");
  await NoteRevision.deleteMany({ vaultId });
  await Note.deleteMany({ vaultId });
  await Folder.deleteMany({ vaultId });
  await Template.deleteMany({ vaultId });
  await Canvas.deleteMany({ vaultId });
  await Vault.deleteOne({ _id: vaultId });
  publish({ type: "vault.deleted", entity: "vault", entityId: vaultId, vaultId, actorId: userId });
}

export async function getTree(userId: string, vaultId: string) {
  await requireVault(userId, vaultId);
  const [folders, notes] = await Promise.all([
    Folder.find({ vaultId }).select("parentId name createdAt updatedAt").sort({ name: 1 }).limit(500).lean(),
    Note.find({ vaultId })
      .select("folderId title tags isDaily dailyDate body updatedAt")
      .sort({ title: 1 })
      .limit(1000)
      .lean(),
  ]);
  return {
    vaultId,
    folders: folders.map((f) => toFolder(f as Record<string, unknown>)),
    notes: notes.map((n) => toSummary(n as Record<string, unknown>)),
  };
}

/* ---------------- folders ---------------- */

async function requireFolder(userId: string, folderId: string) {
  const folder = await Folder.findOne({ _id: folderId, ownerId: userId }).lean();
  if (!folder) throw notFound("Folder not found.");
  return folder as Record<string, unknown>;
}

async function assertNoCycle(vaultId: string, folderId: string, newParentId: string | null): Promise<void> {
  if (!newParentId) return;
  if (newParentId === folderId) throw new ApiError("A folder cannot be moved into itself.", 400, "validation");
  // walk up from newParent; if we meet folderId, it's a cycle
  let cursor: string | null = newParentId;
  for (let depth = 0; depth < 50 && cursor; depth++) {
    if (cursor === folderId) throw new ApiError("A folder cannot be moved into its own child.", 400, "validation");
    const parent = (await Folder.findOne({ _id: cursor, vaultId }).select("parentId").lean()) as { parentId?: unknown } | null;
    cursor = parent?.parentId ? oid(parent.parentId) : null;
  }
}

export async function createFolder(
  userId: string,
  input: { vaultId: string; parentId?: string | null; name: string },
): Promise<FolderDTO> {
  await requireVault(userId, input.vaultId);
  if (input.parentId) {
    const parent = await requireFolder(userId, input.parentId);
    if (oid(parent.vaultId) !== input.vaultId) throw new ApiError("Parent folder belongs to another vault.", 400, "validation");
  }
  const dup = await Folder.findOne({ vaultId: input.vaultId, parentId: input.parentId ?? null, name: input.name }).select("_id").lean();
  if (dup) throw new ApiError("A folder with that name already exists here.", 409, "conflict");
  const folder = await Folder.create({
    vaultId: input.vaultId,
    ownerId: userId,
    parentId: input.parentId ?? null,
    name: input.name,
  });
  publish({ type: "folder.created", entity: "folder", entityId: oid(folder._id), vaultId: input.vaultId, actorId: userId });
  return toFolder(folder.toObject() as Record<string, unknown>);
}

export async function patchFolder(
  userId: string,
  folderId: string,
  patch: { name?: string; parentId?: string | null },
): Promise<FolderDTO> {
  const folder = await requireFolder(userId, folderId);
  const vaultId = oid(folder.vaultId);
  const set: Record<string, unknown> = {};
  if (patch.name !== undefined) set.name = patch.name;
  if (patch.parentId !== undefined) {
    await assertNoCycle(vaultId, folderId, patch.parentId);
    if (patch.parentId) {
      const parent = await requireFolder(userId, patch.parentId);
      if (oid(parent.vaultId) !== vaultId) throw new ApiError("Parent folder belongs to another vault.", 400, "validation");
    }
    set.parentId = patch.parentId;
  }
  if (set.name !== undefined || set.parentId !== undefined) {
    const dup = await Folder.findOne({
      vaultId,
      parentId: set.parentId !== undefined ? (set.parentId as string | null) : folder.parentId ? oid(folder.parentId) : null,
      name: set.name !== undefined ? (set.name as string) : String(folder.name ?? ""),
      _id: { $ne: folderId },
    }).select("_id").lean();
    if (dup) throw new ApiError("A folder with that name already exists here.", 409, "conflict");
  }
  const updated = await Folder.findByIdAndUpdate(folderId, { $set: set }, { new: true, runValidators: true }).lean();
  publish({ type: "folder.updated", entity: "folder", entityId: folderId, vaultId, actorId: userId });
  return toFolder(updated as Record<string, unknown>);
}

export async function deleteFolder(userId: string, folderId: string): Promise<void> {
  const folder = await requireFolder(userId, folderId);
  const vaultId = oid(folder.vaultId);
  // collect descendant folder ids (BFS, bounded)
  const all = await Folder.find({ vaultId }).select("_id parentId").limit(500).lean();
  const childrenOf = new Map<string, string[]>();
  for (const f of all) {
    const pid = f.parentId ? oid(f.parentId) : "";
    const arr = childrenOf.get(pid) ?? [];
    arr.push(oid(f._id));
    childrenOf.set(pid, arr);
  }
  const toDelete = new Set<string>([folderId]);
  const queue = [folderId];
  while (queue.length) {
    const cur = queue.shift()!;
    for (const child of childrenOf.get(cur) ?? []) {
      if (!toDelete.has(child)) {
        toDelete.add(child);
        queue.push(child);
      }
    }
  }
  await NoteRevision.deleteMany({ vaultId, noteId: { $in: await Note.find({ vaultId, folderId: { $in: [...toDelete] } }).select("_id").lean().then((ds) => ds.map((d) => d._id)) } });
  await Note.deleteMany({ vaultId, folderId: { $in: [...toDelete] } });
  await Folder.deleteMany({ _id: { $in: [...toDelete] } });
  publish({ type: "folder.deleted", entity: "folder", entityId: folderId, vaultId, actorId: userId });
}

/* ---------------- notes ---------------- */

async function requireNote(userId: string, noteId: string) {
  const note = await Note.findOne({ _id: noteId, ownerId: userId }).lean();
  if (!note) throw notFound("Note not found.");
  return note as Record<string, unknown>;
}

export async function createNote(
  userId: string,
  input: { vaultId: string; folderId?: string | null; title: string; body?: string },
): Promise<NoteDTO> {
  await requireVault(userId, input.vaultId);
  if (input.folderId) {
    const folder = await requireFolder(userId, input.folderId);
    if (oid(folder.vaultId) !== input.vaultId) throw new ApiError("Folder belongs to another vault.", 400, "validation");
  }
  const dup = await Note.findOne({ vaultId: input.vaultId, title: input.title }).select("_id").lean();
  if (dup) throw new ApiError("A note with that title already exists in this vault.", 409, "conflict");
  const body = input.body ?? "";
  const note = await Note.create({
    vaultId: input.vaultId,
    ownerId: userId,
    folderId: input.folderId ?? null,
    title: input.title,
    body,
    tags: extractTags(body),
  });
  publish({ type: "note.created", entity: "note", entityId: oid(note._id), vaultId: input.vaultId, actorId: userId });
  return toNote(note.toObject() as Record<string, unknown>);
}

export async function getNote(userId: string, noteId: string): Promise<NoteDTO> {
  const note = await requireNote(userId, noteId);
  return toNote(note);
}

export const MAX_REVISIONS_PER_NOTE = 50;

export type RevisionSource = "edit" | "restore" | "template" | "capture";

/**
 * Snapshot a note's current title/body/tags as a revision (no-op when the
 * snapshot would be identical to the latest revision), then prune to the
 * newest MAX_REVISIONS_PER_NOTE revisions for the note.
 */
export async function snapshotRevision(
  note: Record<string, unknown>,
  source: RevisionSource,
): Promise<void> {
  const noteId = oid(note._id);
  const title = String(note.title ?? "");
  const body = String(note.body ?? "");
  const tags = Array.isArray(note.tags) ? (note.tags as string[]) : [];
  const latest = await NoteRevision.findOne({ noteId }).sort({ createdAt: -1 }).select("title body").lean();
  if (latest && String(latest.title) === title && String(latest.body) === body) return;
  await NoteRevision.create({
    noteId,
    vaultId: String(note.vaultId ?? ""),
    ownerId: String(note.ownerId ?? ""),
    title,
    body,
    tags,
    source,
  });
  const excess = await NoteRevision.find({ noteId }).select("_id").sort({ createdAt: -1 }).skip(MAX_REVISIONS_PER_NOTE).lean();
  if (excess.length) {
    await NoteRevision.deleteMany({ _id: { $in: excess.map((d) => d._id) } });
  }
}

export async function patchNote(
  userId: string,
  noteId: string,
  patch: { title?: string; body?: string; folderId?: string | null },
  opts?: { source?: RevisionSource },
): Promise<NoteDTO> {
  const note = await requireNote(userId, noteId);
  const vaultId = oid(note.vaultId);
  const set: Record<string, unknown> = {};
  if (patch.title !== undefined) {
    const dup = await Note.findOne({ vaultId, title: patch.title, _id: { $ne: noteId } }).select("_id").lean();
    if (dup) throw new ApiError("A note with that title already exists in this vault.", 409, "conflict");
    set.title = patch.title;
  }
  if (patch.body !== undefined) {
    set.body = patch.body;
    set.tags = extractTags(patch.body);
  }
  if (patch.folderId !== undefined) {
    if (patch.folderId) {
      const folder = await requireFolder(userId, patch.folderId);
      if (oid(folder.vaultId) !== vaultId) throw new ApiError("Folder belongs to another vault.", 400, "validation");
    }
    set.folderId = patch.folderId;
  }
  // snapshot the pre-change state (skip no-op writes: identical title+body)
  const titleChanged = patch.title !== undefined && patch.title !== String(note.title ?? "");
  const bodyChanged = patch.body !== undefined && patch.body !== String(note.body ?? "");
  if (titleChanged || bodyChanged) {
    await snapshotRevision(note, opts?.source ?? "edit");
  }
  const updated = await Note.findByIdAndUpdate(noteId, { $set: set }, { new: true, runValidators: true }).lean();
  publish({ type: "note.updated", entity: "note", entityId: noteId, vaultId, actorId: userId });
  return toNote(updated as Record<string, unknown>);
}

export type NoteRevisionDTO = {
  id: string;
  noteId: string;
  title: string;
  body: string;
  tags: string[];
  source: RevisionSource;
  createdAt: string;
};

function toRevision(doc: Record<string, unknown>): NoteRevisionDTO {
  return {
    id: oid(doc._id),
    noteId: oid(doc.noteId),
    title: String(doc.title ?? ""),
    body: String(doc.body ?? ""),
    tags: Array.isArray(doc.tags) ? (doc.tags as string[]) : [],
    source: (["edit", "restore", "template", "capture"].includes(String(doc.source)) ? String(doc.source) : "edit") as RevisionSource,
    createdAt: doc.createdAt ? iso(doc.createdAt) : "",
  };
}

export async function listRevisions(userId: string, noteId: string): Promise<NoteRevisionDTO[]> {
  await requireNote(userId, noteId);
  const docs = await NoteRevision.find({ noteId, ownerId: userId })
    .sort({ createdAt: -1 })
    .limit(MAX_REVISIONS_PER_NOTE)
    .lean();
  return docs.map((d) => toRevision(d as Record<string, unknown>));
}

export async function restoreRevision(userId: string, noteId: string, revisionId: string): Promise<NoteDTO> {
  const note = await requireNote(userId, noteId);
  const vaultId = oid(note.vaultId);
  const revision = await NoteRevision.findOne({ _id: revisionId, noteId, ownerId: userId }).lean();
  if (!revision) throw notFound("Revision not found.");
  // restoring is itself undoable: snapshot the current state first
  await snapshotRevision(note, "restore");
  const revTitle = String(revision.title ?? "");
  const revBody = String(revision.body ?? "");
  const set: Record<string, unknown> = { body: revBody, tags: extractTags(revBody) };
  if (revTitle !== String(note.title ?? "")) {
    const dup = await Note.findOne({ vaultId, title: revTitle, _id: { $ne: noteId } }).select("_id").lean();
    if (dup) throw new ApiError("A note with that title already exists in this vault.", 409, "conflict");
    set.title = revTitle;
  }
  const updated = await Note.findByIdAndUpdate(noteId, { $set: set }, { new: true, runValidators: true }).lean();
  publish({ type: "note.restored", entity: "note", entityId: noteId, vaultId, actorId: userId });
  return toNote(updated as Record<string, unknown>);
}

export async function deleteNote(userId: string, noteId: string): Promise<void> {
  const note = await requireNote(userId, noteId);
  await NoteRevision.deleteMany({ noteId });
  await Note.deleteOne({ _id: noteId });
  publish({ type: "note.deleted", entity: "note", entityId: noteId, vaultId: oid(note.vaultId), actorId: userId });
}

/* ---------------- link graph ---------------- */

export type LinkInfo = {
  noteId: string;
  title: string;
  backlinks: { id: string; title: string; excerpt: string }[];
  outgoing: { target: string; resolvedId: string | null; title: string | null; embed: boolean }[];
  unresolved: string[];
};

export async function getNoteLinks(userId: string, noteId: string): Promise<LinkInfo> {
  const note = await requireNote(userId, noteId);
  const vaultId = oid(note.vaultId);
  const all = await Note.find({ vaultId }).select("title body").limit(1000).lean();
  const byTitle = new Map<string, { id: string; title: string }>();
  for (const n of all) byTitle.set(String(n.title).toLowerCase(), { id: oid(n._id), title: String(n.title) });

  const backlinks: LinkInfo["backlinks"] = [];
  for (const n of all) {
    if (oid(n._id) === noteId) continue;
    const links = extractWikilinks(String(n.body ?? ""));
    if (links.some((l) => byTitle.get(l.target.toLowerCase())?.id === noteId)) {
      backlinks.push({ id: oid(n._id), title: String(n.title), excerpt: excerptOf(String(n.body ?? ""), 110) });
    }
  }

  const outgoing: LinkInfo["outgoing"] = [];
  const unresolved: string[] = [];
  for (const l of extractWikilinks(String(note.body ?? ""))) {
    const hit = byTitle.get(l.target.toLowerCase());
    outgoing.push({
      target: l.target,
      resolvedId: hit ? hit.id : null,
      title: hit ? hit.title : null,
      embed: l.embed,
    });
    if (!hit) unresolved.push(l.target);
  }

  return {
    noteId,
    title: String(note.title),
    backlinks: backlinks.sort((a, b) => a.title.localeCompare(b.title)),
    outgoing,
    unresolved,
  };
}

export type GraphData = {
  nodes: { id: string; title: string; tags: string[]; degree: number; isDaily: boolean }[];
  edges: { source: string; target: string }[];
};

export async function getGraph(
  userId: string,
  vaultId: string,
  opts: { tag?: string; focusId?: string },
): Promise<GraphData> {
  await requireVault(userId, vaultId);
  const filter: Record<string, unknown> = { vaultId };
  if (opts.tag) filter.tags = opts.tag.toLowerCase();
  const notes = await Note.find(filter).select("title body tags isDaily").limit(1000).lean();

  const byTitle = new Map<string, string>();
  for (const n of notes) byTitle.set(String(n.title).toLowerCase(), oid(n._id));

  const degree = new Map<string, number>();
  const edgeSet = new Set<string>();
  const edges: GraphData["edges"] = [];
  for (const n of notes) {
    const src = oid(n._id);
    for (const l of extractWikilinks(String(n.body ?? ""))) {
      const dst = byTitle.get(l.target.toLowerCase());
      if (!dst || dst === src) continue;
      const key = `${src}->${dst}`;
      if (edgeSet.has(key)) continue;
      edgeSet.add(key);
      edges.push({ source: src, target: dst });
      degree.set(src, (degree.get(src) ?? 0) + 1);
      degree.set(dst, (degree.get(dst) ?? 0) + 1);
    }
  }

  let nodes = notes.map((n) => ({
    id: oid(n._id),
    title: String(n.title),
    tags: Array.isArray(n.tags) ? (n.tags as string[]) : [],
    degree: degree.get(oid(n._id)) ?? 0,
    isDaily: Boolean(n.isDaily),
  }));

  if (opts.focusId) {
    const keep = new Set<string>([opts.focusId]);
    for (const e of edges) {
      if (e.source === opts.focusId) keep.add(e.target);
      if (e.target === opts.focusId) keep.add(e.source);
    }
    nodes = nodes.filter((n) => keep.has(n.id));
    const keptEdges = edges.filter((e) => keep.has(e.source) && keep.has(e.target));
    return { nodes, edges: keptEdges };
  }
  return { nodes, edges };
}

/* ---------------- tags / search / health ---------------- */

export async function getTags(userId: string, vaultId: string) {
  await requireVault(userId, vaultId);
  const notes = await Note.find({ vaultId }).select("tags").limit(1000).lean();
  const counts = new Map<string, number>();
  for (const n of notes) {
    for (const t of (n.tags as string[]) ?? []) counts.set(t, (counts.get(t) ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag));
}

export async function searchNotes(
  userId: string,
  vaultId: string,
  q: string,
  opts: { limit: number; page: number },
) {
  await requireVault(userId, vaultId);
  const query = q.trim().slice(0, 100);
  if (query.length < 2) return { items: [] as NoteSummaryDTO[], total: 0 };
  const rx = new RegExp(escapeRegex(query), "i");
  const filter = { vaultId, $or: [{ title: rx }, { body: rx }] };
  const total = await Note.countDocuments(filter);
  const docs = await Note.find(filter)
    .select("folderId title tags isDaily dailyDate body updatedAt")
    .sort({ updatedAt: -1 })
    .skip((opts.page - 1) * opts.limit)
    .limit(opts.limit)
    .lean();
  return { items: docs.map((d) => toSummary(d as Record<string, unknown>)), total };
}

export async function getHealthPanel(userId: string, vaultId: string) {
  await requireVault(userId, vaultId);
  const notes = await Note.find({ vaultId })
    .select("title body tags updatedAt isDaily")
    .limit(1000)
    .lean();

  const byTitle = new Map<string, string>();
  for (const n of notes) byTitle.set(String(n.title).toLowerCase(), oid(n._id));

  const inbound = new Map<string, number>();
  const outbound = new Map<string, number>();
  const broken: { fromId: string; fromTitle: string; target: string }[] = [];
  const brokenSeen = new Set<string>();

  for (const n of notes) {
    const src = oid(n._id);
    let outCount = 0;
    for (const l of extractWikilinks(String(n.body ?? ""))) {
      const dst = byTitle.get(l.target.toLowerCase());
      if (dst && dst !== src) {
        inbound.set(dst, (inbound.get(dst) ?? 0) + 1);
        outCount++;
      } else if (!dst) {
        const key = `${src}|${l.target.toLowerCase()}`;
        if (!brokenSeen.has(key)) {
          brokenSeen.add(key);
          broken.push({ fromId: src, fromTitle: String(n.title), target: l.target });
        }
      }
    }
    outbound.set(src, outCount);
  }

  const orphans = notes
    .filter((n) => (inbound.get(oid(n._id)) ?? 0) === 0 && (outbound.get(oid(n._id)) ?? 0) === 0)
    .map((n) => ({ id: oid(n._id), title: String(n.title) }));

  const mostLinked = notes
    .map((n) => ({ id: oid(n._id), title: String(n.title), inbound: inbound.get(oid(n._id)) ?? 0 }))
    .filter((x) => x.inbound > 0)
    .sort((a, b) => b.inbound - a.inbound)
    .slice(0, 10);

  const cutoff = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const stale = notes
    .filter((n) => new Date(String(n.updatedAt)).getTime() < cutoff.getTime())
    .sort((a, b) => String(a.updatedAt).localeCompare(String(b.updatedAt)))
    .slice(0, 10)
    .map((n) => ({ id: oid(n._id), title: String(n.title), updatedAt: iso(n.updatedAt) }));

  return {
    totalNotes: notes.length,
    totalLinks: [...inbound.values()].reduce((a, b) => a + b, 0),
    orphans,
    brokenLinks: broken.sort((a, b) => a.target.localeCompare(b.target)),
    mostLinked,
    stale,
  };
}

/* ---------------- daily notes ---------------- */

export function todayKey(d = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

async function findOrCreateFolderByName(userId: string, vaultId: string, name: string): Promise<string> {
  const existing = await Folder.findOne({ vaultId, name }).select("_id").lean();
  if (existing) return oid(existing._id);
  const created = await Folder.create({ vaultId, ownerId: userId, name });
  return oid(created._id);
}

export async function openDailyNote(
  userId: string,
  vaultId: string,
  dateKey: string,
  dailyFolderName: string,
): Promise<NoteDTO> {
  await requireVault(userId, vaultId);
  const existing = await Note.findOne({ vaultId, dailyDate: dateKey }).lean();
  if (existing) return toNote(existing as Record<string, unknown>);

  const folderId = await findOrCreateFolderByName(userId, vaultId, dailyFolderName);
  const pretty = new Date(`${dateKey}T12:00:00`).toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });
  const body = `# ${pretty}\n\n## Focus\n\n- \n\n## Notes\n\n\n\n## Gratitude\n\n- \n\n#daily\n`;
  try {
    const note = await Note.create({
      vaultId,
      ownerId: userId,
      folderId,
      title: dateKey,
      body,
      tags: extractTags(body),
      isDaily: true,
      dailyDate: dateKey,
    });
    publish({ type: "note.daily_created", entity: "note", entityId: oid(note._id), vaultId, actorId: userId });
    return toNote(note.toObject() as Record<string, unknown>);
  } catch (err) {
    // race: another request created it (unique partial index)
    const raced = await Note.findOne({ vaultId, dailyDate: dateKey }).lean();
    if (raced) return toNote(raced as Record<string, unknown>);
    throw err;
  }
}

export async function getDailyCalendar(userId: string, vaultId: string, month?: string) {
  await requireVault(userId, vaultId);
  const now = new Date();
  const prefix = month ?? `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  const rx = new RegExp(`^${escapeRegex(prefix)}-`);
  const notes = await Note.find({ vaultId, dailyDate: rx }).select("dailyDate title").limit(100).lean();
  const days = new Set(notes.map((n) => String(n.dailyDate)));

  // streak: consecutive days ending today (or yesterday if today not yet written)
  const all = await Note.find({ vaultId, isDaily: true }).select("dailyDate").limit(1000).lean();
  const dateSet = new Set(all.map((n) => String(n.dailyDate)));
  let streak = 0;
  const cursor = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (!dateSet.has(todayKey(cursor))) cursor.setDate(cursor.getDate() - 1);
  while (dateSet.has(todayKey(cursor))) {
    streak++;
    cursor.setDate(cursor.getDate() - 1);
  }

  return { month: prefix, days: [...days].sort(), streak, today: todayKey(now) };
}

export async function quickCapture(userId: string, vaultId: string, text: string): Promise<NoteDTO> {
  await requireVault(userId, vaultId);
  const inbox = await Note.findOne({ vaultId, title: "Inbox" }).lean();
  if (!inbox) {
    const created = await Note.create({
      vaultId,
      ownerId: userId,
      title: "Inbox",
      body: `# Inbox\n\n- ${text}\n`,
      tags: ["inbox"],
    });
    publish({ type: "note.created", entity: "note", entityId: oid(created._id), vaultId, actorId: userId });
    return toNote(created.toObject() as Record<string, unknown>);
  }
  const stamp = todayKey();
  await snapshotRevision(inbox as Record<string, unknown>, "capture");
  const updated = await Note.findByIdAndUpdate(
    inbox._id,
    { $set: { body: `${String(inbox.body ?? "")}\n- [${stamp}] ${text}` } },
    { new: true },
  ).lean();
  publish({ type: "note.updated", entity: "note", entityId: oid(inbox._id), vaultId, actorId: userId });
  return toNote(updated as Record<string, unknown>);
}

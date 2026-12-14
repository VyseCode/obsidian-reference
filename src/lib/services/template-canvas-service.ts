import { Template, Canvas, Note } from "@/lib/models";
import { ApiError, notFound } from "@/lib/api";
import { publish } from "@/lib/events";
import { oid, iso } from "@/lib/serialize";
import { extractTags } from "@/lib/markdown";
import { requireVault, snapshotRevision } from "@/lib/services/vault-service";

export type TemplateDTO = {
  id: string;
  vaultId: string;
  name: string;
  body: string;
  category: string;
  createdAt: string;
  updatedAt: string;
};

function toTemplate(doc: Record<string, unknown>): TemplateDTO {
  return {
    id: oid(doc._id),
    vaultId: oid(doc.vaultId),
    name: String(doc.name ?? ""),
    body: String(doc.body ?? ""),
    category: String(doc.category ?? "General"),
    createdAt: doc.createdAt ? iso(doc.createdAt) : "",
    updatedAt: doc.updatedAt ? iso(doc.updatedAt) : "",
  };
}

export async function listTemplates(userId: string, vaultId: string): Promise<TemplateDTO[]> {
  await requireVault(userId, vaultId);
  const docs = await Template.find({ vaultId }).sort({ category: 1, name: 1 }).limit(200).lean();
  return docs.map((d) => toTemplate(d as Record<string, unknown>));
}

async function requireTemplate(userId: string, templateId: string) {
  const t = await Template.findOne({ _id: templateId, ownerId: userId }).lean();
  if (!t) throw notFound("Template not found.");
  return t as Record<string, unknown>;
}

export async function createTemplate(
  userId: string,
  input: { vaultId: string; name: string; body?: string; category?: string },
): Promise<TemplateDTO> {
  await requireVault(userId, input.vaultId);
  const dup = await Template.findOne({ vaultId: input.vaultId, name: input.name }).select("_id").lean();
  if (dup) throw new ApiError("A template with that name already exists.", 409, "conflict");
  const t = await Template.create({
    vaultId: input.vaultId,
    ownerId: userId,
    name: input.name,
    body: input.body ?? "",
    category: input.category ?? "General",
  });
  publish({ type: "template.created", entity: "template", entityId: oid(t._id), vaultId: input.vaultId, actorId: userId });
  return toTemplate(t.toObject() as Record<string, unknown>);
}

export async function patchTemplate(
  userId: string,
  templateId: string,
  patch: { name?: string; body?: string; category?: string },
): Promise<TemplateDTO> {
  const t = await requireTemplate(userId, templateId);
  if (patch.name !== undefined) {
    const dup = await Template.findOne({ vaultId: oid(t.vaultId), name: patch.name, _id: { $ne: templateId } }).select("_id").lean();
    if (dup) throw new ApiError("A template with that name already exists.", 409, "conflict");
  }
  const updated = await Template.findByIdAndUpdate(templateId, { $set: patch }, { new: true, runValidators: true }).lean();
  publish({ type: "template.updated", entity: "template", entityId: templateId, vaultId: oid(t.vaultId), actorId: userId });
  return toTemplate(updated as Record<string, unknown>);
}

export async function deleteTemplate(userId: string, templateId: string): Promise<void> {
  const t = await requireTemplate(userId, templateId);
  await Template.deleteOne({ _id: templateId });
  publish({ type: "template.deleted", entity: "template", entityId: templateId, vaultId: oid(t.vaultId), actorId: userId });
}

function applyTemplateVars(body: string, title: string): string {
  const today = new Date().toISOString().slice(0, 10);
  return body
    .replace(/\{\{title\}\}/g, title)
    .replace(/\{\{date\}\}/g, today)
    .replace(/\{\{time\}\}/g, new Date().toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" }));
}

export async function applyTemplate(
  userId: string,
  templateId: string,
  input: { vaultId: string; title?: string; folderId?: string | null; appendToNoteId?: string },
) {
  await requireVault(userId, input.vaultId);
  const t = await requireTemplate(userId, templateId);
  if (oid(t.vaultId) !== input.vaultId) throw new ApiError("Template belongs to another vault.", 400, "validation");

  if (input.appendToNoteId) {
    const note = await Note.findOne({ _id: input.appendToNoteId, ownerId: userId, vaultId: input.vaultId }).lean();
    if (!note) throw notFound("Note not found.");
    const noteId = oid(note._id);
    await snapshotRevision(note as Record<string, unknown>, "template");
    const body = `${String(note.body ?? "")}\n\n${applyTemplateVars(String(t.body ?? ""), String(note.title))}`;
    const updated = await Note.findByIdAndUpdate(
      noteId,
      { $set: { body, tags: extractTags(body) } },
      { new: true },
    ).lean();
    publish({ type: "note.updated", entity: "note", entityId: noteId, vaultId: input.vaultId, actorId: userId });
    return { noteId, created: false, title: String(updated?.title ?? note.title) };
  }

  const title = input.title ?? String(t.name ?? "");
  const dup = await Note.findOne({ vaultId: input.vaultId, title }).select("_id").lean();
  if (dup) throw new ApiError("A note with that title already exists in this vault.", 409, "conflict");
  const body = applyTemplateVars(String(t.body ?? ""), title);
  const note = await Note.create({
    vaultId: input.vaultId,
    ownerId: userId,
    folderId: input.folderId ?? null,
    title,
    body,
    tags: extractTags(body),
  });
  publish({ type: "note.created", entity: "note", entityId: oid(note._id), vaultId: input.vaultId, actorId: userId });
  return { noteId: oid(note._id), created: true, title };
}

/* ---------------- canvas ---------------- */

export type CanvasNodeDTO = {
  id: string;
  kind: "note" | "text";
  noteId: string | null;
  text: string;
  x: number;
  y: number;
  w: number;
  h: number;
};
export type CanvasEdgeDTO = { id: string; fromNodeId: string; toNodeId: string; label: string };
export type CanvasDTO = {
  id: string;
  vaultId: string;
  name: string;
  nodes: CanvasNodeDTO[];
  edges: CanvasEdgeDTO[];
  updatedAt: string;
};

function toCanvas(doc: Record<string, unknown>): CanvasDTO {
  const nodes = (Array.isArray(doc.nodes) ? doc.nodes : []) as Record<string, unknown>[];
  const edges = (Array.isArray(doc.edges) ? doc.edges : []) as Record<string, unknown>[];
  return {
    id: oid(doc._id),
    vaultId: oid(doc.vaultId),
    name: String(doc.name ?? ""),
    nodes: nodes.map((n) => ({
      id: oid(n._id),
      kind: (n.kind === "text" ? "text" : "note") as "note" | "text",
      noteId: n.noteId ? oid(n.noteId) : null,
      text: String(n.text ?? ""),
      x: Number(n.x ?? 0),
      y: Number(n.y ?? 0),
      w: Number(n.w ?? 220),
      h: Number(n.h ?? 120),
    })),
    edges: edges.map((e) => ({
      id: oid(e._id),
      fromNodeId: String(e.fromNodeId ?? ""),
      toNodeId: String(e.toNodeId ?? ""),
      label: String(e.label ?? ""),
    })),
    updatedAt: doc.updatedAt ? iso(doc.updatedAt) : "",
  };
}

export async function listCanvases(userId: string, vaultId: string): Promise<CanvasDTO[]> {
  await requireVault(userId, vaultId);
  const docs = await Canvas.find({ vaultId }).select("name nodes edges updatedAt").sort({ updatedAt: -1 }).limit(100).lean();
  return docs.map((d) => toCanvas(d as Record<string, unknown>));
}

async function requireCanvas(userId: string, canvasId: string) {
  const c = await Canvas.findOne({ _id: canvasId, ownerId: userId }).lean();
  if (!c) throw notFound("Canvas not found.");
  return c as Record<string, unknown>;
}

export async function createCanvas(userId: string, vaultId: string, name: string): Promise<CanvasDTO> {
  await requireVault(userId, vaultId);
  const c = await Canvas.create({ vaultId, ownerId: userId, name, nodes: [], edges: [] });
  publish({ type: "canvas.created", entity: "canvas", entityId: oid(c._id), vaultId, actorId: userId });
  return toCanvas(c.toObject() as Record<string, unknown>);
}

export async function getCanvas(userId: string, canvasId: string): Promise<CanvasDTO> {
  const c = await requireCanvas(userId, canvasId);
  return toCanvas(c);
}

export async function patchCanvas(
  userId: string,
  canvasId: string,
  patch: {
    name?: string;
    nodes?: { id?: string; kind: "note" | "text"; noteId?: string | null; text?: string; x: number; y: number; w?: number; h?: number }[];
    edges?: { fromNodeId: string; toNodeId: string; label?: string }[];
  },
): Promise<CanvasDTO> {
  const c = await requireCanvas(userId, canvasId);
  const vaultId = oid(c.vaultId);
  const set: Record<string, unknown> = {};

  if (patch.name !== undefined) set.name = patch.name;

  if (patch.nodes !== undefined) {
    // validate note refs belong to this vault
    const noteIds = patch.nodes.filter((n) => n.kind === "note" && n.noteId).map((n) => n.noteId!);
    if (noteIds.length) {
      const found = await Note.find({ vaultId, _id: { $in: noteIds } }).select("_id").lean();
      if (found.length !== new Set(noteIds).size) {
        throw new ApiError("A canvas node references a note outside this vault.", 400, "validation");
      }
    }
    set.nodes = patch.nodes.map((n) => ({
      ...(n.id ? { _id: n.id } : {}),
      kind: n.kind,
      noteId: n.kind === "note" ? n.noteId ?? null : null,
      text: n.text ?? "",
      x: n.x,
      y: n.y,
      w: n.w ?? 220,
      h: n.h ?? 120,
    }));
  }

  if (patch.edges !== undefined) {
    const nodeList = (set.nodes as { _id?: string }[] | undefined) ?? ((c.nodes as Record<string, unknown>[]) ?? []);
    const validIds = new Set<string>();
    for (const n of nodeList) {
      if (n._id) validIds.add(oid(n._id));
    }
    const seen = new Set<string>();
    const edges: { fromNodeId: string; toNodeId: string; label: string }[] = [];
    for (const e of patch.edges) {
      if (e.fromNodeId === e.toNodeId) continue;
      const key = `${e.fromNodeId}->${e.toNodeId}`;
      if (seen.has(key)) continue;
      seen.add(key);
      // prune edges pointing at nodes that no longer exist
      if (validIds.size > 0 && (!validIds.has(e.fromNodeId) || !validIds.has(e.toNodeId))) continue;
      edges.push({ fromNodeId: e.fromNodeId, toNodeId: e.toNodeId, label: e.label ?? "" });
    }
    set.edges = edges;
  }

  const updated = await Canvas.findByIdAndUpdate(canvasId, { $set: set }, { new: true, runValidators: true }).lean();
  publish({ type: "canvas.updated", entity: "canvas", entityId: canvasId, vaultId, actorId: userId });
  return toCanvas(updated as Record<string, unknown>);
}

export async function deleteCanvas(userId: string, canvasId: string): Promise<void> {
  const c = await requireCanvas(userId, canvasId);
  await Canvas.deleteOne({ _id: canvasId });
  publish({ type: "canvas.deleted", entity: "canvas", entityId: canvasId, vaultId: oid(c.vaultId), actorId: userId });
}

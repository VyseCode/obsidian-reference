import { models, model, Schema, type Model, type InferSchemaType } from "mongoose";

function cached<T>(name: string, schema: Schema<T>): Model<T> {
  return ((models as Record<string, Model<T> | undefined>)[name] as Model<T> | undefined) ??
    model<T>(name, schema);
}

const userSchema = new Schema(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    displayName: { type: String, required: true, trim: true, maxlength: 80 },
    bio: { type: String, default: "", trim: true, maxlength: 280 },
    editorFontSize: { type: Number, default: 16, min: 12, max: 22 },
    defaultPreview: { type: Boolean, default: true },
    dailyFolder: { type: String, default: "Journal", trim: true, maxlength: 120 },
    seedKey: { type: String, unique: true, sparse: true },
  },
  { timestamps: true, strict: true },
);
export type UserDoc = InferSchemaType<typeof userSchema>;
export const User = cached<UserDoc>("User", userSchema);

const vaultSchema = new Schema(
  {
    ownerId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    seedKey: { type: String, unique: true, sparse: true },
  },
  { timestamps: true, strict: true },
);
vaultSchema.index({ ownerId: 1, createdAt: 1 });
export type VaultDoc = InferSchemaType<typeof vaultSchema>;
export const Vault = cached<VaultDoc>("Vault", vaultSchema);

const folderSchema = new Schema(
  {
    vaultId: { type: Schema.Types.ObjectId, ref: "Vault", required: true, index: true },
    ownerId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    parentId: { type: Schema.Types.ObjectId, ref: "Folder", default: null, index: true },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    seedKey: { type: String, unique: true, sparse: true },
  },
  { timestamps: true, strict: true },
);
folderSchema.index({ vaultId: 1, parentId: 1, name: 1 });
export type FolderDoc = InferSchemaType<typeof folderSchema>;
export const Folder = cached<FolderDoc>("Folder", folderSchema);

const noteSchema = new Schema(
  {
    vaultId: { type: Schema.Types.ObjectId, ref: "Vault", required: true, index: true },
    ownerId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    folderId: { type: Schema.Types.ObjectId, ref: "Folder", default: null, index: true },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    body: { type: String, default: "", maxlength: 100000 },
    tags: { type: [String], default: [] },
    isDaily: { type: Boolean, default: false },
    dailyDate: { type: String, default: null, maxlength: 10 },
    seedKey: { type: String, unique: true, sparse: true },
  },
  { timestamps: true, strict: true },
);
noteSchema.index({ vaultId: 1, folderId: 1, title: 1 });
noteSchema.index({ vaultId: 1, tags: 1 });
noteSchema.index({ vaultId: 1, dailyDate: 1 }, { unique: true, partialFilterExpression: { dailyDate: { $type: "string" } } });
noteSchema.index({ title: "text", body: "text" });
export type NoteDoc = InferSchemaType<typeof noteSchema>;
export const Note = cached<NoteDoc>("Note", noteSchema);

const noteRevisionSchema = new Schema(
  {
    noteId: { type: Schema.Types.ObjectId, ref: "Note", required: true, index: true },
    vaultId: { type: Schema.Types.ObjectId, ref: "Vault", required: true, index: true },
    ownerId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    body: { type: String, default: "", maxlength: 100000 },
    tags: { type: [String], default: [] },
    source: { type: String, enum: ["edit", "restore", "template", "capture"], default: "edit" },
    seedKey: { type: String, unique: true, sparse: true },
  },
  { timestamps: true, strict: true },
);
noteRevisionSchema.index({ noteId: 1, createdAt: -1 });
export type NoteRevisionDoc = InferSchemaType<typeof noteRevisionSchema>;
export const NoteRevision = cached<NoteRevisionDoc>("NoteRevision", noteRevisionSchema);

const templateSchema = new Schema(
  {
    vaultId: { type: Schema.Types.ObjectId, ref: "Vault", required: true, index: true },
    ownerId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    body: { type: String, default: "", maxlength: 20000 },
    category: { type: String, default: "General", trim: true, maxlength: 40 },
    seedKey: { type: String, unique: true, sparse: true },
  },
  { timestamps: true, strict: true },
);
templateSchema.index({ vaultId: 1, name: 1 });
export type TemplateDoc = InferSchemaType<typeof templateSchema>;
export const Template = cached<TemplateDoc>("Template", templateSchema);

const canvasNodeSchema = new Schema(
  {
    kind: { type: String, enum: ["note", "text"], required: true },
    noteId: { type: Schema.Types.ObjectId, ref: "Note", default: null },
    text: { type: String, default: "", maxlength: 500 },
    x: { type: Number, required: true },
    y: { type: Number, required: true },
    w: { type: Number, default: 220 },
    h: { type: Number, default: 120 },
  },
  { _id: true },
);

const canvasEdgeSchema = new Schema(
  {
    fromNodeId: { type: String, required: true },
    toNodeId: { type: String, required: true },
    label: { type: String, default: "", maxlength: 80 },
  },
  { _id: true },
);

const canvasSchema = new Schema(
  {
    vaultId: { type: Schema.Types.ObjectId, ref: "Vault", required: true, index: true },
    ownerId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    nodes: { type: [canvasNodeSchema], default: [] },
    edges: { type: [canvasEdgeSchema], default: [] },
    seedKey: { type: String, unique: true, sparse: true },
  },
  { timestamps: true, strict: true },
);
canvasSchema.index({ vaultId: 1, createdAt: -1 });
export type CanvasDoc = InferSchemaType<typeof canvasSchema>;
export const Canvas = cached<CanvasDoc>("Canvas", canvasSchema);

import type { Types } from "mongoose";

export function oid(v: unknown): string {
  if (v == null) return "";
  if (typeof v === "string") return v;
  if (v instanceof Date) return v.toISOString();
  const t = v as Types.ObjectId;
  if (typeof t.toString === "function") return t.toString();
  return String(v);
}

export function iso(v: unknown): string {
  if (v instanceof Date) return v.toISOString();
  if (typeof v === "string") return v;
  return new Date(String(v)).toISOString();
}

type LeanDoc = Record<string, unknown> & { _id?: unknown; createdAt?: unknown; updatedAt?: unknown };

export function baseFields(doc: LeanDoc) {
  return {
    id: oid(doc._id),
    createdAt: doc.createdAt ? iso(doc.createdAt) : "",
    updatedAt: doc.updatedAt ? iso(doc.updatedAt) : "",
  };
}

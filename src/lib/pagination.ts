export function clampLimit(raw: string | null | undefined, fallback = 20, max = 100): number {
  const n = raw == null ? NaN : Number.parseInt(raw, 10);
  if (Number.isNaN(n)) return fallback;
  return Math.min(Math.max(n, 1), max);
}

export function clampPage(raw: string | null | undefined): number {
  const n = raw == null ? NaN : Number.parseInt(raw, 10);
  if (Number.isNaN(n)) return 1;
  return Math.min(Math.max(n, 1), 10000);
}

export function escapeRegex(input: string): string {
  return input.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function encodeCursor(createdAt: Date | string, id: string): string {
  const iso = createdAt instanceof Date ? createdAt.toISOString() : createdAt;
  return Buffer.from(JSON.stringify({ c: iso, i: id }), "utf8").toString("base64url");
}

export function decodeCursor(raw: string): { createdAt: Date; id: string } | null {
  try {
    const parsed = JSON.parse(Buffer.from(raw, "base64url").toString("utf8")) as {
      c?: unknown;
      i?: unknown;
    };
    if (typeof parsed.c !== "string" || typeof parsed.i !== "string") return null;
    const d = new Date(parsed.c);
    if (Number.isNaN(d.getTime())) return null;
    return { createdAt: d, id: parsed.i };
  } catch {
    return null;
  }
}

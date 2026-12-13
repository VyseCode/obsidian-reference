import { test } from "node:test";
import assert from "node:assert/strict";
import {
  registerSchema,
  loginSchema,
  createNoteSchema,
  patchNoteSchema,
  settingsSchema,
  dailyOpenSchema,
  patchCanvasSchema,
} from "../src/lib/schemas";
import { clampLimit, clampPage, escapeRegex, encodeCursor, decodeCursor } from "../src/lib/pagination";

const OID = "64b64c000000000000000a01";

test("registerSchema accepts valid payload and normalizes email", () => {
  const parsed = registerSchema.parse({ email: "  ADA@Example.TEST ", password: "Demo1234!", displayName: "Ada" });
  assert.equal(parsed.email, "ada@example.test");
});

test("registerSchema rejects weak passwords and unknown fields", () => {
  assert.throws(() => registerSchema.parse({ email: "a@b.test", password: "short1", displayName: "A" }));
  assert.throws(() => registerSchema.parse({ email: "a@b.test", password: "longenough", displayName: "A" }));
  assert.throws(() => registerSchema.parse({ email: "a@b.test", password: "Demo1234!", displayName: "A", role: "admin" }));
});

test("loginSchema rejects bad email", () => {
  assert.throws(() => loginSchema.parse({ email: "nope", password: "x" }));
});

test("createNoteSchema validates ids", () => {
  assert.ok(createNoteSchema.parse({ vaultId: OID, title: "T" }));
  assert.throws(() => createNoteSchema.parse({ vaultId: "nope", title: "T" }));
  assert.throws(() => createNoteSchema.parse({ vaultId: OID, title: "  " }));
});

test("patchNoteSchema rejects empty patch and locked fields", () => {
  assert.throws(() => patchNoteSchema.parse({}));
  assert.throws(() => patchNoteSchema.parse({ ownerId: OID }));
  assert.ok(patchNoteSchema.parse({ body: "new" }));
});

test("settingsSchema clamps via validation range", () => {
  assert.throws(() => settingsSchema.parse({ editorFontSize: 99 }));
  assert.throws(() => settingsSchema.parse({}));
  assert.ok(settingsSchema.parse({ editorFontSize: 18 }));
});

test("dailyOpenSchema validates date format", () => {
  assert.ok(dailyOpenSchema.parse({ vaultId: OID, date: "2026-12-14" }));
  assert.throws(() => dailyOpenSchema.parse({ vaultId: OID, date: "14/12/2026" }));
});

test("patchCanvasSchema accepts nodes with client ids", () => {
  const parsed = patchCanvasSchema.parse({
    nodes: [{ id: OID, kind: "text", text: "hi", x: 1, y: 2 }],
    edges: [{ fromNodeId: OID, toNodeId: OID }],
  });
  assert.equal(parsed.nodes?.[0].id, OID);
});

test("clampLimit and clampPage bound values", () => {
  assert.equal(clampLimit("9999", 20, 100), 100);
  assert.equal(clampLimit("0", 20, 100), 1);
  assert.equal(clampLimit(null, 20, 100), 20);
  assert.equal(clampLimit("abc", 20, 100), 20);
  assert.equal(clampPage("999999"), 10000);
  assert.equal(clampPage("-5"), 1);
});

test("escapeRegex neutralizes regex metachars", () => {
  assert.equal(escapeRegex(".*"), "\\.\\*");
  assert.equal(escapeRegex("a+b?"), "a\\+b\\?");
  const rx = new RegExp(escapeRegex(".*"), "i");
  assert.ok(rx.test("literal .* here"));
  assert.ok(!rx.test("anything"));
});

test("cursor encode/decode round-trips and rejects tampering", () => {
  const d = new Date("2026-12-14T10:00:00.000Z");
  const encoded = encodeCursor(d, OID);
  const decoded = decodeCursor(encoded);
  assert.equal(decoded?.id, OID);
  assert.equal(decoded?.createdAt.toISOString(), d.toISOString());
  assert.equal(decodeCursor("!!!not-base64!!!"), null);
  assert.equal(decodeCursor(Buffer.from("{}").toString("base64url")), null);
});

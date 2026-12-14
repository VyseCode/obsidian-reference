import { test } from "node:test";
import assert from "node:assert/strict";
import { MAX_REVISIONS_PER_NOTE } from "../src/lib/services/vault-service";

test("revision cap is 50 per note", () => {
  assert.equal(MAX_REVISIONS_PER_NOTE, 50);
});

test("NoteRevision model exposes the expected fields and source enum", async () => {
  const { NoteRevision } = await import("../src/lib/models");
  const paths = Object.keys(NoteRevision.schema.paths);
  for (const p of ["noteId", "vaultId", "ownerId", "title", "body", "tags", "source", "createdAt", "updatedAt"]) {
    assert.ok(paths.includes(p), `missing path ${p}`);
  }
  const sourcePath = NoteRevision.schema.path("source") as { enumValues?: string[] };
  assert.deepEqual(sourcePath.enumValues, ["edit", "restore", "template", "capture"]);
});

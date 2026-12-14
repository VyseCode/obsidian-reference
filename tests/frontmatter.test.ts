import { test } from "node:test";
import assert from "node:assert/strict";
import {
  parseFrontmatter,
  serializeFrontmatter,
  setFrontmatter,
  mergeTags,
  frontmatterAliases,
  renderMarkdown,
  excerptOf,
  countWords,
  extractHeadings,
} from "../src/lib/markdown";
import { notePropertiesSchema, patchPropertiesSchema, searchQuerySchema } from "../src/lib/schemas";
import { parsePropertyFilter } from "../src/lib/services/vault-service";

test("parseFrontmatter parses scalars, booleans, numbers, dates, inline lists", () => {
  const body = `---
status: done
priority: 3
ratio: 1.5
reviewed: true
due: 2026-12-20
tags: [project/atlas, active]
quoted: "true"
---

# Hello
`;
  const parsed = parseFrontmatter(body);
  assert.equal(parsed.found, true);
  assert.deepEqual(parsed.properties, {
    status: "done",
    priority: 3,
    ratio: 1.5,
    reviewed: true,
    due: "2026-12-20",
    tags: ["project/atlas", "active"],
    quoted: "true",
  });
  assert.ok(parsed.content.startsWith("\n# Hello"));
});

test("parseFrontmatter parses block lists and lowercases keys", () => {
  const parsed = parseFrontmatter("---\nStatus: open\ntags:\n  - one\n  - two\n---\nBody");
  assert.deepEqual(parsed.properties, { status: "open", tags: ["one", "two"] });
  assert.equal(parsed.content, "Body");
});

test("parseFrontmatter ignores malformed/unterminated blocks safely", () => {
  const unterminated = parseFrontmatter("---\nstatus: done\n\n# No closing fence");
  assert.equal(unterminated.found, false);
  assert.deepEqual(unterminated.properties, {});
  assert.equal(unterminated.content, "---\nstatus: done\n\n# No closing fence");

  const notAtStart = parseFrontmatter("# Title\n\n---\nstatus: done\n---\n");
  assert.equal(notAtStart.found, false);

  const junkLines = parseFrontmatter("---\nthis is not yaml at all\nstatus: ok\n---\nBody");
  assert.deepEqual(junkLines.properties, { status: "ok" });
});

test("serializeFrontmatter round-trips through the parser", () => {
  const props = { status: "in-progress", priority: 2, reviewed: false, due: "2027-01-15", tags: ["a", "b"], note: "has: colon" };
  const body = serializeFrontmatter(props, "# Title\n");
  const parsed = parseFrontmatter(body);
  assert.deepEqual(parsed.properties, props);
  assert.equal(parsed.content, "# Title\n");
});

test("setFrontmatter inserts, replaces, and removes the block", () => {
  const withFm = setFrontmatter("# Title\n\nBody", { status: "done" });
  assert.ok(withFm.startsWith("---\nstatus: done\n---\n"));
  const replaced = setFrontmatter(withFm, { status: "open", count: 1 });
  assert.deepEqual(parseFrontmatter(replaced).properties, { status: "open", count: 1 });
  assert.equal(setFrontmatter(withFm, {}), "# Title\n\nBody");
});

test("mergeTags merges frontmatter tags with inline tags", () => {
  const props = { tags: ["Project/Atlas", "extra"] };
  assert.deepEqual(mergeTags(props, "text #inline and #project/atlas"), ["extra", "inline", "project/atlas"]);
  assert.deepEqual(frontmatterAliases({ aliases: ["Atlas Hub"] }), ["Atlas Hub"]);
  assert.deepEqual(frontmatterAliases({ aliases: "Solo" }), ["Solo"]);
});

test("renderers skip the frontmatter block", () => {
  const body = "---\nstatus: done\n---\n# Real Heading\n\nHello world";
  const html = renderMarkdown(body);
  assert.ok(html.includes("<h1>Real Heading</h1>"));
  assert.ok(!html.includes("status: done"));
  assert.ok(!excerptOf(body).includes("status"));
  assert.equal(countWords(body), 5); // "# Real Heading Hello world" (frontmatter excluded)
  assert.deepEqual(extractHeadings(body), [{ level: 1, text: "Real Heading" }]);
});

test("notePropertiesSchema validates keys, values, and count", () => {
  assert.ok(notePropertiesSchema.parse({ status: "done", n: 3, ok: true, list: ["a"] }));
  assert.throws(() => notePropertiesSchema.parse({ "bad key!": "x" }));
  assert.throws(() => notePropertiesSchema.parse({ nested: { a: 1 } }));
  assert.throws(() => patchPropertiesSchema.parse({ properties: {}, extra: 1 }));
  assert.ok(searchQuerySchema.parse({ property: "status:done" }));
});

test("parsePropertyFilter parses key:value and bare keys", () => {
  assert.deepEqual(parsePropertyFilter("status:done"), { key: "status", value: "done" });
  assert.deepEqual(parsePropertyFilter("Status"), { key: "status", value: undefined });
  assert.deepEqual(parsePropertyFilter("due:2026-12-20"), { key: "due", value: "2026-12-20" });
  assert.equal(parsePropertyFilter(""), null);
  assert.equal(parsePropertyFilter("bad key!:x"), null);
});

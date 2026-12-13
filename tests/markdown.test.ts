import { test } from "node:test";
import assert from "node:assert/strict";
import {
  extractWikilinks,
  extractTags,
  renderMarkdown,
  extractHeadings,
  countWords,
  parseWikilinkInner,
  type ResolveMap,
} from "../src/lib/markdown";

test("extractWikilinks parses plain, alias, heading, embed", () => {
  const links = extractWikilinks("See [[Alpha]] and [[Beta|the beta note]] and [[Gamma#Section]] and ![[Delta]]");
  assert.equal(links.length, 4);
  assert.deepEqual(links.map((l) => l.target), ["Alpha", "Beta", "Gamma", "Delta"]);
  assert.equal(links[1].alias, "the beta note");
  assert.equal(links[2].heading, "Section");
  assert.equal(links[3].embed, true);
  assert.equal(links[0].embed, false);
});

test("extractWikilinks dedupes by target+heading", () => {
  const links = extractWikilinks("[[Alpha]] [[Alpha]] [[Alpha#H]]");
  assert.equal(links.length, 2);
});

test("parseWikilinkInner splits alias and heading", () => {
  assert.deepEqual(parseWikilinkInner("Note#Head|Label"), { target: "Note", heading: "Head", alias: "Label" });
  assert.deepEqual(parseWikilinkInner("  Note  "), { target: "Note", heading: undefined, alias: undefined });
});

test("extractTags finds tags, lowercases, ignores code and headings", () => {
  const tags = extractTags("# Heading\nSome #Project/Atlas and #daily text\n`#notatag` and ```\n#also-not\n```\n#Meta");
  assert.deepEqual(tags, ["daily", "meta", "project/atlas"]);
});

test("extractTags ignores pure numbers and trailing slashes", () => {
  assert.deepEqual(extractTags("issue #123 and #done/"), ["done"]);
});

test("renderMarkdown escapes raw HTML (no XSS)", () => {
  const html = renderMarkdown('<script>alert(1)</script> and <img src=x onerror=alert(2)>');
  assert.ok(!html.includes("<script>"));
  assert.ok(!html.includes("<img"));
  assert.ok(html.includes("&lt;script&gt;"));
});

test("renderMarkdown renders headings, lists, tasks, code, quote", () => {
  const html = renderMarkdown("# Title\n\n- one\n- [ ] todo\n- [x] done\n\n> quoted\n\n```\ncode <b>\n```");
  assert.ok(html.includes("<h1>Title</h1>"));
  assert.ok(html.includes("<li>one</li>"));
  assert.ok(html.includes('type="checkbox"'));
  assert.ok(html.includes("checked"));
  assert.ok(html.includes("<blockquote>"));
  assert.ok(html.includes("&lt;b&gt;"));
});

test("renderMarkdown resolves wikilinks and marks unresolved", () => {
  const resolve: ResolveMap = new Map([["alpha", { id: "abc123", title: "Alpha" }]]);
  const html = renderMarkdown("Go to [[Alpha]] or [[Missing Note]]", resolve);
  assert.ok(html.includes('data-note-id="abc123"'));
  assert.ok(html.includes("mv-wikilink-unresolved"));
  assert.ok(html.includes("Missing Note"));
});

test("renderMarkdown renders embeds with excerpt", () => {
  const resolve: ResolveMap = new Map([["alpha", { id: "abc123", title: "Alpha", excerpt: "Alpha excerpt" }]]);
  const html = renderMarkdown("![[Alpha]]", resolve);
  assert.ok(html.includes("mv-embed"));
  assert.ok(html.includes("Alpha excerpt"));
});

test("renderMarkdown bold/italic/inline code/links", () => {
  const html = renderMarkdown("**bold** and *italic* and `code` and [site](https://example.test)");
  assert.ok(html.includes("<strong>bold</strong>"));
  assert.ok(html.includes("<em>italic</em>"));
  assert.ok(html.includes("<code>code</code>"));
  assert.ok(html.includes('href="https://example.test"'));
});

test("renderMarkdown blocks javascript: URLs", () => {
  const html = renderMarkdown("[click](javascript:alert(1))");
  assert.ok(!html.includes("javascript:"));
});

test("extractHeadings skips fenced code", () => {
  const hs = extractHeadings("# One\n\n```\n# not a heading\n```\n\n## Two");
  assert.deepEqual(hs, [
    { level: 1, text: "One" },
    { level: 2, text: "Two" },
  ]);
});

test("countWords counts words outside code", () => {
  assert.equal(countWords("hello world\n\n```\nmany words here\n```"), 2);
});

/**
 * Pure markdown helpers: wikilink/tag extraction + a small SAFE renderer.
 * The renderer escapes HTML first, then applies a conservative subset.
 * No raw user HTML ever reaches the DOM.
 */

export type WikilinkRef = {
  /** raw target inside [[...]] before | or # */
  target: string;
  /** heading fragment after #, if any */
  heading?: string;
  /** display alias after |, if any */
  alias?: string;
  /** true for ![[...]] embeds */
  embed: boolean;
  /** full matched text */
  raw: string;
};

const WIKILINK_RE = /(!?)\[\[([^\]\n]+)\]\]/g;

export function parseWikilinkInner(inner: string): { target: string; heading?: string; alias?: string } {
  let rest = inner.trim();
  let alias: string | undefined;
  const pipe = rest.indexOf("|");
  if (pipe >= 0) {
    alias = rest.slice(pipe + 1).trim() || undefined;
    rest = rest.slice(0, pipe).trim();
  }
  let heading: string | undefined;
  const hash = rest.indexOf("#");
  if (hash >= 0) {
    heading = rest.slice(hash + 1).trim() || undefined;
    rest = rest.slice(0, hash).trim();
  }
  return { target: rest, heading, alias };
}

export function extractWikilinks(body: string): WikilinkRef[] {
  const out: WikilinkRef[] = [];
  const seen = new Set<string>();
  for (const m of body.matchAll(WIKILINK_RE)) {
    const embed = m[1] === "!";
    const { target, heading, alias } = parseWikilinkInner(m[2]);
    if (!target) continue;
    const key = `${embed ? "!" : ""}${target.toLowerCase()}|${heading ?? ""}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ target, heading, alias, embed, raw: m[0] });
  }
  return out;
}

/** Strip fenced code blocks and inline code so #tags/links inside code are ignored. */
export function stripCode(body: string): string {
  return body
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/`[^`\n]*`/g, " ");
}

const TAG_RE = /(^|[\s(])#([A-Za-z][A-Za-z0-9_/-]*)/g;

export function extractTags(body: string): string[] {
  const text = stripCode(body);
  const tags = new Set<string>();
  for (const m of text.matchAll(TAG_RE)) {
    const tag = m[2].toLowerCase().replace(/\/+$/, "");
    if (tag && !/^\d+$/.test(tag)) tags.add(tag);
  }
  return [...tags].sort();
}

export function escapeHtml(input: string): string {
  return input
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export type ResolveMap = Map<string, { id: string; title: string; excerpt?: string }>;

function inline(text: string, resolve?: ResolveMap): string {
  let s = escapeHtml(text);

  // code spans first (protect from further transforms)
  const codeSpans: string[] = [];
  s = s.replace(/`([^`\n]+)`/g, (_m, code: string) => {
    codeSpans.push(`<code>${code}</code>`);
    return `\u0001${codeSpans.length - 1}\u0001`;
  });

  // embeds ![[target]] (already escaped; brackets survive escaping)
  s = s.replace(/!\[\[([^\]]+)\]\]/g, (_m, inner: string) => {
    const { target, alias } = parseWikilinkInner(inner);
    const hit = resolve?.get(target.toLowerCase());
    const label = escapeHtml(alias ?? target);
    if (hit) {
      const excerpt = hit.excerpt ? escapeHtml(hit.excerpt) : "";
      return `<span class="mv-embed" data-note-id="${hit.id}"><span class="mv-embed-title">${label}</span>${excerpt ? `<span>${excerpt}</span>` : ""}</span>`;
    }
    return `<span class="mv-embed"><span class="mv-embed-title">${label}</span><span>Embedded note not found</span></span>`;
  });

  // wikilinks [[target|alias]]
  s = s.replace(/\[\[([^\]]+)\]\]/g, (_m, inner: string) => {
    const { target, alias } = parseWikilinkInner(inner);
    const label = escapeHtml(alias ?? target);
    const hit = resolve?.get(target.toLowerCase());
    if (hit) {
      return `<a class="mv-wikilink" data-note-id="${hit.id}" href="#" data-wikilink="${escapeHtml(target)}">${label}</a>`;
    }
    return `<a class="mv-wikilink-unresolved" href="#" data-wikilink="${escapeHtml(target)}" title="Note does not exist yet">${label}</a>`;
  });

  // markdown links [text](url) — only http(s)/mailto, else plain text
  s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_m, label: string, url: string) => {
    const safe = /^(https?:|mailto:)/i.test(url) ? url : "#";
    return `<a href="${safe}" target="_blank" rel="noopener noreferrer">${label}</a>`;
  });

  // bold / italic
  s = s.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  s = s.replace(/__([^_]+)__/g, "<strong>$1</strong>");
  s = s.replace(/(^|[^*])\*([^*\n]+)\*/g, "$1<em>$2</em>");
  s = s.replace(/(^|[^_])_([^_\n]+)_/g, "$1<em>$2</em>");

  // tags (not inside already-produced attributes is acceptable for this subset)
  s = s.replace(/(^|[\s(])#([A-Za-z][A-Za-z0-9_/-]*)/g, (_m, pre: string, tag: string) => {
    return `${pre}<span class="mv-tag" data-tag="${tag.toLowerCase()}">#${tag}</span>`;
  });

  // restore code spans
  s = s.replace(/\u0001(\d+)\u0001/g, (_m, i: string) => codeSpans[Number(i)] ?? "");
  return s;
}

export function renderMarkdown(body: string, resolve?: ResolveMap): string {
  const lines = parseFrontmatter(body).content.replace(/\r\n/g, "\n").split("\n");
  const html: string[] = [];
  let i = 0;
  let listType: "ul" | "ol" | null = null;
  let para: string[] = [];

  const flushPara = () => {
    if (para.length) {
      html.push(`<p>${inline(para.join(" "), resolve)}</p>`);
      para = [];
    }
  };
  const closeList = () => {
    if (listType) {
      html.push(`</${listType}>`);
      listType = null;
    }
  };

  while (i < lines.length) {
    const line = lines[i];

    // fenced code
    const fence = line.match(/^```(\w*)\s*$/);
    if (fence) {
      flushPara();
      closeList();
      const buf: string[] = [];
      i++;
      while (i < lines.length && !/^```\s*$/.test(lines[i])) {
        buf.push(lines[i]);
        i++;
      }
      i++; // closing fence
      html.push(`<pre><code>${escapeHtml(buf.join("\n"))}</code></pre>`);
      continue;
    }

    const heading = line.match(/^(#{1,6})\s+(.*)$/);
    if (heading) {
      flushPara();
      closeList();
      const level = heading[1].length;
      html.push(`<h${level}>${inline(heading[2].trim(), resolve)}</h${level}>`);
      i++;
      continue;
    }

    if (/^\s*(-{3,}|\*{3,}|_{3,})\s*$/.test(line)) {
      flushPara();
      closeList();
      html.push("<hr/>");
      i++;
      continue;
    }

    const quote = line.match(/^>\s?(.*)$/);
    if (quote) {
      flushPara();
      closeList();
      const buf = [quote[1]];
      i++;
      while (i < lines.length && /^>\s?/.test(lines[i])) {
        buf.push(lines[i].replace(/^>\s?/, ""));
        i++;
      }
      html.push(`<blockquote>${inline(buf.join(" "), resolve)}</blockquote>`);
      continue;
    }

    // table (header row + separator row)
    if (line.includes("|") && i + 1 < lines.length && /^\s*\|?[\s:|-]+\|?\s*$/.test(lines[i + 1]) && lines[i + 1].includes("-")) {
      flushPara();
      closeList();
      const splitRow = (r: string) =>
        r.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map((c) => c.trim());
      const head = splitRow(line);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && lines[i].includes("|") && lines[i].trim() !== "") {
        rows.push(splitRow(lines[i]));
        i++;
      }
      const thead = `<thead><tr>${head.map((c) => `<th>${inline(c, resolve)}</th>`).join("")}</tr></thead>`;
      const tbody = `<tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${inline(c, resolve)}</td>`).join("")}</tr>`).join("")}</tbody>`;
      html.push(`<table>${thead}${tbody}</table>`);
      continue;
    }

    const task = line.match(/^(\s*)[-*+]\s+\[([ xX])\]\s+(.*)$/);
    const ulItem = line.match(/^(\s*)[-*+]\s+(.*)$/);
    const olItem = line.match(/^(\s*)\d+[.)]\s+(.*)$/);

    if (task) {
      flushPara();
      if (listType !== "ul") {
        closeList();
        html.push("<ul>");
        listType = "ul";
      }
      const checked = task[2].toLowerCase() === "x" ? " checked disabled" : " disabled";
      html.push(`<li><input type="checkbox"${checked}/>${inline(task[3], resolve)}</li>`);
      i++;
      continue;
    }
    if (ulItem || olItem) {
      flushPara();
      const want = ulItem ? "ul" : "ol";
      if (listType !== want) {
        closeList();
        html.push(`<${want}>`);
        listType = want;
      }
      html.push(`<li>${inline((ulItem ?? olItem)![2], resolve)}</li>`);
      i++;
      continue;
    }

    if (line.trim() === "") {
      flushPara();
      closeList();
      i++;
      continue;
    }

    closeList();
    para.push(line.trim());
    i++;
  }
  flushPara();
  closeList();
  return html.join("\n");
}

export type HeadingRef = { level: number; text: string };

export function extractHeadings(body: string): HeadingRef[] {
  const out: HeadingRef[] = [];
  let inFence = false;
  for (const line of parseFrontmatter(body).content.split("\n")) {
    if (/^```/.test(line)) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;
    const m = line.match(/^(#{1,6})\s+(.*)$/);
    if (m) out.push({ level: m[1].length, text: m[2].trim() });
  }
  return out;
}

export function countWords(body: string): number {
  const text = stripCode(parseFrontmatter(body).content).replace(/\[\[([^\]|]+)(?:\|[^\]]*)?\]\]/g, "$1");
  const words = text.match(/\S+/g);
  return words ? words.length : 0;
}

/* ---------------- frontmatter (note properties) ----------------
 * Hand-rolled YAML subset parser/serializer for a leading `--- ... ---`
 * block. The body stays the source of truth; services denormalize the
 * parsed map onto the Note document (mirroring the inline-tags pattern).
 * Supported values: quoted/plain scalars, booleans, numbers, ISO dates,
 * inline lists `[a, b]`, and block lists (`key:` followed by `- item`).
 * Malformed blocks are ignored safely (treated as ordinary body text).
 */

export type PropertyValue = string | number | boolean | string[];

export type ParsedFrontmatter = {
  /** parsed key -> value map (keys lowercased) */
  properties: Record<string, PropertyValue>;
  /** body with the frontmatter block removed */
  content: string;
  /** true when a well-formed leading block was found */
  found: boolean;
};

const FM_KEY_RE = /^([A-Za-z0-9_-]+)\s*:\s*(.*)$/;
const FM_ITEM_RE = /^\s*-\s+(.*)$/;
const FM_DATE_RE = /^\d{4}-\d{2}-\d{2}([T ]\d{2}:\d{2}(:\d{2})?)?$/;

function parseScalar(raw: string): PropertyValue {
  const v = raw.trim();
  if (v.startsWith("[") && v.endsWith("]")) {
    const inner = v.slice(1, -1).trim();
    if (!inner) return [];
    return inner.split(",").map((s) => unquote(s.trim())).filter((s) => s !== "");
  }
  const unquoted = unquote(v);
  if (unquoted !== v) return unquoted; // quoted scalars stay strings
  if (v === "true") return true;
  if (v === "false") return false;
  if (/^-?\d+$/.test(v)) return Number.parseInt(v, 10);
  if (/^-?\d*\.\d+$/.test(v)) return Number.parseFloat(v);
  return v; // plain string (ISO dates included — kept as strings)
}

function unquote(v: string): string {
  if (v.length >= 2 && v.startsWith('"') && v.endsWith('"')) {
    return v.slice(1, -1).replace(/\\"/g, '"').replace(/\\\\/g, "\\");
  }
  if (v.length >= 2 && v.startsWith("'") && v.endsWith("'")) {
    return v.slice(1, -1).replace(/''/g, "'");
  }
  return v;
}

export function parseFrontmatter(body: string): ParsedFrontmatter {
  const none: ParsedFrontmatter = { properties: {}, content: body, found: false };
  if (!body.startsWith("---\n") && !body.startsWith("---\r\n")) return none;
  const lines = body.replace(/\r\n/g, "\n").split("\n");
  if (lines[0].trim() !== "---") return none;
  let end = -1;
  for (let i = 1; i < lines.length; i++) {
    if (lines[i].trim() === "---" || lines[i].trim() === "...") {
      end = i;
      break;
    }
  }
  if (end < 0) return none; // unterminated block: ignore safely

  const properties: Record<string, PropertyValue> = {};
  let listKey: string | null = null;
  for (let i = 1; i < end; i++) {
    const line = lines[i];
    if (line.trim() === "" || line.trim().startsWith("#")) continue;
    const item = line.match(FM_ITEM_RE);
    if (item && listKey) {
      const cur = properties[listKey];
      const arr = Array.isArray(cur) ? cur : [];
      arr.push(unquote(item[1].trim()));
      properties[listKey] = arr;
      continue;
    }
    const kv = line.match(FM_KEY_RE);
    if (!kv) continue; // unknown line shape: skip, never throw
    const key = kv[1].toLowerCase();
    const raw = kv[2].trim();
    if (raw === "") {
      properties[key] = [];
      listKey = key;
    } else {
      properties[key] = parseScalar(raw);
      listKey = null;
    }
  }
  return { properties, content: lines.slice(end + 1).join("\n"), found: true };
}

function formatScalar(v: PropertyValue): string {
  if (Array.isArray(v)) return `[${v.map((s) => formatScalar(s)).join(", ")}]`;
  if (typeof v === "boolean") return v ? "true" : "false";
  if (typeof v === "number") return String(v);
  // quote when the plain form would re-parse as another type or break YAML
  if (
    v === "" ||
    /^(true|false)$/i.test(v) ||
    /^-?\d+(\.\d+)?$/.test(v) ||
    FM_DATE_RE.test(v) ||
    /[:#[\]{},&*!|>'"%@`]/.test(v) ||
    v.trim() !== v
  ) {
    return `"${v.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;
  }
  return v;
}

/** Serialize properties back into a leading frontmatter block + content. */
export function serializeFrontmatter(properties: Record<string, PropertyValue>, content: string): string {
  const keys = Object.keys(properties).sort();
  if (keys.length === 0) return content;
  const block = ["---", ...keys.map((k) => `${k}: ${formatScalar(properties[k])}`), "---", ""].join("\n");
  return `${block}${content}`;
}

/** Replace (or insert/remove) the frontmatter block of a body. */
export function setFrontmatter(body: string, properties: Record<string, PropertyValue>): string {
  const { content } = parseFrontmatter(body);
  return serializeFrontmatter(properties, content);
}

/** Frontmatter `tags:`/`aliases:` merged with inline `#tags` (lowercased, deduped). */
export function mergeTags(properties: Record<string, PropertyValue>, body: string): string[] {
  const tags = new Set(extractTags(body));
  const fm = properties.tags;
  const fmList = Array.isArray(fm) ? fm : typeof fm === "string" && fm ? [fm] : [];
  for (const t of fmList) {
    const clean = t.trim().replace(/^#/, "").toLowerCase().replace(/\/+$/, "");
    if (clean && !/^\d+$/.test(clean)) tags.add(clean);
  }
  return [...tags].sort();
}

export function frontmatterAliases(properties: Record<string, PropertyValue>): string[] {
  const a = properties.aliases;
  const list = Array.isArray(a) ? a : typeof a === "string" && a ? [a] : [];
  return list.map((s) => s.trim()).filter(Boolean);
}

export function excerptOf(body: string, max = 140): string {
  const text = stripCode(parseFrontmatter(body).content)
    .replace(/!\[\[[^\]]+\]\]/g, " ")
    .replace(/\[\[([^\]|]+)(?:\|([^\]]*))?\]\]/g, (_m, t: string, a?: string) => a ?? t)
    .replace(/[#>*`_-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return text.length > max ? `${text.slice(0, max).trimEnd()}…` : text;
}

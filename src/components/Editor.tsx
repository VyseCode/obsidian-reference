"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { renderMarkdown, countWords, parseFrontmatter, type ResolveMap, type PropertyValue } from "@/lib/markdown";
import type { Note, NoteSummary } from "@/components/types";
import { IconEdit, IconEye, IconPlus, IconX } from "@/components/icons";

type PropKind = "text" | "number" | "checkbox" | "date" | "list" | "link";

function kindOf(value: PropertyValue): PropKind {
  if (typeof value === "boolean") return "checkbox";
  if (typeof value === "number") return "number";
  if (Array.isArray(value)) return "list";
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return "date";
  if (/^\[\[[^\]]+\]\]$/.test(value) || /^https?:\/\//.test(value)) return "link";
  return "text";
}

function coerceValue(kind: PropKind, raw: string): PropertyValue {
  if (kind === "number") {
    const n = Number(raw);
    return Number.isFinite(n) ? n : 0;
  }
  if (kind === "list") return raw.split(",").map((s) => s.trim()).filter(Boolean);
  return raw;
}

export function Editor({
  note,
  summaries,
  fontSize,
  defaultPreview,
  onSave,
  onSaveProperties,
  onOpenNote,
  onOpenTag,
  onCreateUnresolved,
}: {
  note: Note;
  summaries: NoteSummary[];
  fontSize: number;
  defaultPreview: boolean;
  onSave: (noteId: string, patch: { title?: string; body?: string }) => Promise<void>;
  onSaveProperties: (noteId: string, properties: Record<string, PropertyValue>) => Promise<unknown>;
  onOpenNote: (noteId: string) => void;
  onOpenTag: (tag: string) => void;
  onCreateUnresolved: (title: string) => void;
}) {
  const [title, setTitle] = useState(note.title);
  const [body, setBody] = useState(note.body);
  const [preview, setPreview] = useState(defaultPreview);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [propsOpen, setPropsOpen] = useState(false);
  const [newPropKey, setNewPropKey] = useState("");
  const [newPropKind, setNewPropKind] = useState<PropKind>("text");
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const bodyRef = useRef<HTMLTextAreaElement>(null);

  // reset when switching notes (deferred to satisfy lint + avoid cascade)
  useEffect(() => {
    const t = setTimeout(() => {
      setTitle(note.title);
      setBody(note.body);
      setDirty(false);
      setPreview(defaultPreview);
    }, 0);
    return () => clearTimeout(t);
  }, [note.id, note.title, note.body, defaultPreview]);

  const resolveMap: ResolveMap = useMemo(() => {
    const m: ResolveMap = new Map();
    for (const s of summaries) {
      m.set(s.title.toLowerCase(), { id: s.id, title: s.title, excerpt: s.excerpt });
    }
    return m;
  }, [summaries]);

  const html = useMemo(() => (preview ? renderMarkdown(body, resolveMap) : ""), [preview, body, resolveMap]);
  const words = useMemo(() => countWords(body), [body]);
  // properties are parsed live from the body so panel edits and textarea edits stay in sync
  const properties = useMemo(() => parseFrontmatter(body).properties, [body]);
  const propEntries = useMemo(() => Object.entries(properties).sort(([a], [b]) => a.localeCompare(b)), [properties]);

  async function applyProperties(next: Record<string, PropertyValue>) {
    // cancel any pending body autosave; the properties endpoint rewrites the
    // frontmatter block server-side from the latest saved body, so flush first
    if (saveTimer.current) clearTimeout(saveTimer.current);
    setSaving(true);
    try {
      await onSave(note.id, { title, body });
      const saved = await onSaveProperties(note.id, next);
      void saved;
      setDirty(false);
    } catch {
      setDirty(true);
    } finally {
      setSaving(false);
    }
  }

  function setProperty(key: string, value: PropertyValue) {
    void applyProperties({ ...properties, [key]: value });
  }

  function removeProperty(key: string) {
    const next = { ...properties };
    delete next[key];
    void applyProperties(next);
  }

  function addProperty() {
    const key = newPropKey.trim().toLowerCase();
    if (!/^[a-z0-9_-]{1,40}$/.test(key) || key in properties) return;
    const initial: PropertyValue =
      newPropKind === "checkbox" ? false : newPropKind === "number" ? 0 : newPropKind === "list" ? [] : "";
    setNewPropKey("");
    void applyProperties({ ...properties, [key]: initial });
  }
  const readingMins = Math.max(1, Math.round(words / 200));

  function scheduleSave(nextTitle: string, nextBody: string) {
    setDirty(true);
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      setSaving(true);
      onSave(note.id, { title: nextTitle, body: nextBody })
        .then(() => setDirty(false))
        .catch(() => setDirty(true))
        .finally(() => setSaving(false));
    }, 700);
  }

  function handlePreviewClick(e: React.MouseEvent<HTMLDivElement>) {
    const target = e.target as HTMLElement;
    const link = target.closest<HTMLElement>("[data-note-id]");
    if (link?.dataset.noteId) {
      e.preventDefault();
      onOpenNote(link.dataset.noteId);
      return;
    }
    const unresolved = target.closest<HTMLElement>("[data-wikilink]");
    if (unresolved?.dataset.wikilink && unresolved.classList.contains("mv-wikilink-unresolved")) {
      e.preventDefault();
      onCreateUnresolved(unresolved.dataset.wikilink);
      return;
    }
    const tag = target.closest<HTMLElement>("[data-tag]");
    if (tag?.dataset.tag) {
      onOpenTag(tag.dataset.tag);
    }
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex items-center gap-1 border-b border-border-subtle px-3 py-1.5">
        <button
          type="button"
          onClick={() => setPreview(false)}
          aria-pressed={!preview}
          className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[13px] transition-colors ${!preview ? "bg-accent-soft text-accent" : "text-text-secondary hover:bg-bg-hover"}`}
        >
          <IconEdit size={14} /> Edit
        </button>
        <button
          type="button"
          onClick={() => setPreview(true)}
          aria-pressed={preview}
          className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[13px] transition-colors ${preview ? "bg-accent-soft text-accent" : "text-text-secondary hover:bg-bg-hover"}`}
        >
          <IconEye size={14} /> Preview
        </button>
        <button
          type="button"
          onClick={() => setPropsOpen((v) => !v)}
          aria-expanded={propsOpen}
          className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[13px] transition-colors ${propsOpen ? "bg-accent-soft text-accent" : "text-text-secondary hover:bg-bg-hover"}`}
        >
          Properties{propEntries.length ? ` (${propEntries.length})` : ""}
        </button>
        <span className="ml-auto text-[12px] text-text-muted" role="status">
          {saving ? "Saving…" : dirty ? "Unsaved changes" : "Saved"}
        </span>
      </div>

      <div className="mv-scroll min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto w-full max-w-[760px] px-6 py-5 sm:px-10">
          <input
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              scheduleSave(e.target.value, body);
            }}
            aria-label="Note title"
            className="w-full bg-transparent text-[26px] font-bold text-text-primary outline-none placeholder:text-text-muted"
            placeholder="Untitled"
          />
          {propsOpen ? (
            <div className="mt-3 rounded-lg border border-border-subtle bg-bg-panel p-3" aria-label="Note properties">
              {propEntries.length === 0 ? (
                <p className="text-[13px] text-text-muted">No properties yet. Add one below — it becomes a YAML frontmatter block at the top of the note.</p>
              ) : (
                <ul className="flex flex-col gap-1.5">
                  {propEntries.map(([key, value]) => (
                    <PropertyRow
                      key={key}
                      propKey={key}
                      value={value}
                      onChange={(v) => setProperty(key, v)}
                      onRemove={() => removeProperty(key)}
                    />
                  ))}
                </ul>
              )}
              <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-border-subtle pt-3">
                <input
                  value={newPropKey}
                  onChange={(e) => setNewPropKey(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addProperty();
                    }
                  }}
                  placeholder="property name"
                  aria-label="New property name"
                  className="h-8 w-36 rounded-md border border-border-subtle bg-bg-input px-2 text-[13px] text-text-primary placeholder:text-text-muted focus:border-accent focus:outline-none"
                />
                <select
                  value={newPropKind}
                  onChange={(e) => setNewPropKind(e.target.value as PropKind)}
                  aria-label="New property type"
                  className="h-8 rounded-md border border-border-subtle bg-bg-input px-2 text-[13px] text-text-primary focus:border-accent focus:outline-none"
                >
                  <option value="text">Text</option>
                  <option value="number">Number</option>
                  <option value="checkbox">Checkbox</option>
                  <option value="date">Date</option>
                  <option value="list">List</option>
                  <option value="link">Link</option>
                </select>
                <button
                  type="button"
                  onClick={addProperty}
                  disabled={!/^[a-z0-9_-]{1,40}$/i.test(newPropKey.trim()) || newPropKey.trim().toLowerCase() in properties}
                  className="inline-flex h-8 items-center gap-1 rounded-md bg-accent px-2.5 text-[13px] font-medium text-white transition-opacity disabled:opacity-50"
                >
                  <IconPlus size={14} /> Add property
                </button>
                <span className="text-[12px] text-text-muted">Search with <code className="font-mono">property=status:done</code></span>
              </div>
            </div>
          ) : null}

          {note.tags.length > 0 ? (
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {note.tags.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => onOpenTag(t)}
                  className="rounded-full bg-accent-soft px-2 py-0.5 text-[12px] font-medium text-accent hover:bg-accent hover:text-white"
                >
                  #{t}
                </button>
              ))}
            </div>
          ) : null}

          {preview ? (
            <div
              className="mv-md mt-4 text-text-primary"
              style={{ fontSize }}
              onClick={handlePreviewClick}
              // html is produced by our safe renderer (escapes all user HTML first)
              dangerouslySetInnerHTML={{ __html: html }}
            />
          ) : (
            <textarea
              ref={bodyRef}
              value={body}
              onChange={(e) => {
                setBody(e.target.value);
                scheduleSave(title, e.target.value);
              }}
              aria-label="Note body (markdown)"
              className="mt-3 min-h-[55vh] w-full resize-y bg-transparent leading-[1.65] text-text-primary outline-none placeholder:text-text-muted"
              style={{ fontSize, fontFamily: "var(--font-mono)", fontSizeAdjust: undefined }}
              placeholder={"Write in markdown…\n\n# Heading\n- a list item\n- [ ] a task\nLink notes with [[Wikilinks]] and tag with #tags."}
              spellCheck={false}
            />
          )}
        </div>
      </div>

      <div className="flex items-center gap-4 border-t border-border-subtle px-4 text-[12px] text-text-muted" style={{ height: "var(--statusbar-h)" }}>
        <span>{words} words</span>
        <span>{readingMins} min read</span>
        <span className="ml-auto hidden sm:inline">Markdown · [[wikilinks]] · #tags</span>
      </div>
    </div>
  );
}

function PropertyRow({
  propKey,
  value,
  onChange,
  onRemove,
}: {
  propKey: string;
  value: PropertyValue;
  onChange: (v: PropertyValue) => void;
  onRemove: () => void;
}) {
  const kind = kindOf(value);
  const inputCls =
    "h-8 min-w-0 flex-1 rounded-md border border-border-subtle bg-bg-input px-2 text-[13px] text-text-primary placeholder:text-text-muted focus:border-accent focus:outline-none";
  return (
    <li className="flex items-center gap-2">
      <span className="w-28 shrink-0 truncate text-[13px] font-medium text-text-secondary" title={propKey}>
        {propKey}
      </span>
      <span className="w-16 shrink-0 text-[11px] tracking-wide text-text-muted uppercase">{kind}</span>
      {kind === "checkbox" ? (
        <input
          type="checkbox"
          checked={value === true}
          onChange={(e) => onChange(e.target.checked)}
          aria-label={`Property ${propKey}`}
          className="h-4 w-4 accent-[var(--accent)]"
        />
      ) : kind === "date" ? (
        <input
          type="date"
          value={String(value)}
          onChange={(e) => onChange(e.target.value)}
          aria-label={`Property ${propKey}`}
          className={inputCls}
        />
      ) : kind === "number" ? (
        <input
          type="number"
          value={String(value)}
          onChange={(e) => onChange(coerceValue("number", e.target.value))}
          aria-label={`Property ${propKey}`}
          className={inputCls}
        />
      ) : kind === "list" ? (
        <input
          type="text"
          value={Array.isArray(value) ? value.join(", ") : String(value)}
          onChange={(e) => onChange(coerceValue("list", e.target.value))}
          aria-label={`Property ${propKey} (comma-separated list)`}
          placeholder="one, two, three"
          className={inputCls}
        />
      ) : (
        <input
          type="text"
          value={String(value)}
          onChange={(e) => onChange(e.target.value)}
          aria-label={`Property ${propKey}`}
          placeholder={kind === "link" ? "[[Note]] or https://…" : ""}
          className={inputCls}
        />
      )}
      <button
        type="button"
        onClick={onRemove}
        aria-label={`Remove property ${propKey}`}
        className="shrink-0 rounded p-1 text-text-muted transition-colors hover:bg-bg-hover hover:text-danger"
      >
        <IconX size={14} />
      </button>
    </li>
  );
}

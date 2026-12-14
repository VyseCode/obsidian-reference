"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { renderMarkdown, countWords, type ResolveMap } from "@/lib/markdown";
import type { Note, NoteSummary } from "@/components/types";
import { IconEdit, IconEye, IconHistory } from "@/components/icons";

export function Editor({
  note,
  summaries,
  fontSize,
  defaultPreview,
  onSave,
  onOpenHistory,
  onOpenNote,
  onOpenTag,
  onCreateUnresolved,
}: {
  note: Note;
  summaries: NoteSummary[];
  fontSize: number;
  defaultPreview: boolean;
  onSave: (noteId: string, patch: { title?: string; body?: string }) => Promise<void>;
  onOpenHistory: (noteId: string) => void;
  onOpenNote: (noteId: string) => void;
  onOpenTag: (tag: string) => void;
  onCreateUnresolved: (title: string) => void;
}) {
  const [title, setTitle] = useState(note.title);
  const [body, setBody] = useState(note.body);
  const [preview, setPreview] = useState(defaultPreview);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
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
          onClick={() => onOpenHistory(note.id)}
          aria-label="Note history"
          title="Version history"
          className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[13px] text-text-secondary transition-colors hover:bg-bg-hover hover:text-text-primary"
        >
          <IconHistory size={14} /> History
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

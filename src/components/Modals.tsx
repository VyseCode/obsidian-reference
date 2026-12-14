"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import type { CanvasBoard, DailyCalendar, NoteRevision, NoteSummary, Template, User } from "@/components/types";
import { Button, Field, Modal, Select, Switch, TextArea, TextInput } from "@/components/ui/primitives";
import { IconCalendar, IconFlame, IconSearch, IconTemplate } from "@/components/icons";

export function SearchModal({
  open,
  onClose,
  summaries,
  onOpenNote,
}: {
  open: boolean;
  onClose: () => void;
  summaries: NoteSummary[];
  onOpenNote: (id: string) => void;
}) {
  const [q, setQ] = useState("");
  const [results, setResults] = useState<NoteSummary[] | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) {
      const t = setTimeout(() => {
        setQ("");
        setResults(null);
      }, 0);
      return () => clearTimeout(t);
    }
  }, [open]);

  async function runSearch(value: string) {
    setQ(value);
    if (value.trim().length < 2) {
      setResults(null);
      return;
    }
    setBusy(true);
    try {
      const vaultId = summaries[0]?.vaultId ?? "";
      const res = await fetch(`/api/search?q=${encodeURIComponent(value)}&vaultId=${vaultId}&limit=50`, { credentials: "same-origin" });
      const body = (await res.json()) as { ok: boolean; data?: { items: NoteSummary[] } };
      setResults(body.ok && body.data ? body.data.items : []);
    } catch {
      setResults([]);
    } finally {
      setBusy(false);
    }
  }

  const localMatches = useMemo(() => {
    if (results || q.trim().length < 2) return null;
    const needle = q.trim().toLowerCase();
    return summaries.filter((s) => s.title.toLowerCase().includes(needle) || s.excerpt.toLowerCase().includes(needle)).slice(0, 12);
  }, [q, results, summaries]);

  const shown = results ?? localMatches;

  return (
    <Modal open={open} onClose={onClose} title="Quick search" wide>
      <div className="flex flex-col gap-3">
        <div className="relative">
          <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-text-muted">
            <IconSearch size={16} />
          </span>
          <input
            value={q}
            onChange={(e) => runSearch(e.target.value)}
            placeholder="Search titles and content…"
            aria-label="Search notes"
            className="h-10 w-full rounded-md border border-border-subtle bg-bg-input pr-3 pl-9 text-sm text-text-primary placeholder:text-text-muted focus:border-accent focus:outline-none"
            autoFocus
          />
        </div>
        {busy ? <p className="text-[13px] text-text-muted">Searching…</p> : null}
        {shown ? (
          shown.length === 0 ? (
            <p className="py-6 text-center text-sm text-text-muted">No notes match “{q}”.</p>
          ) : (
            <ul className="mv-scroll max-h-[46vh] overflow-y-auto">
              {shown.map((s) => (
                <li key={s.id}>
                  <button
                    type="button"
                    onClick={() => {
                      onOpenNote(s.id);
                      onClose();
                    }}
                    className="w-full rounded-md px-3 py-2 text-left transition-colors hover:bg-bg-hover"
                  >
                    <span className="block truncate text-sm font-medium text-text-primary">{s.title}</span>
                    <span className="block truncate text-[12px] text-text-muted">{s.excerpt}</span>
                  </button>
                </li>
              ))}
            </ul>
          )
        ) : (
          <p className="py-2 text-[13px] text-text-muted">Type at least 2 characters to search note titles and content.</p>
        )}
      </div>
    </Modal>
  );
}

export function DailyModal({
  open,
  onClose,
  calendar,
  onOpenDate,
  onPrevMonth,
  onNextMonth,
}: {
  open: boolean;
  onClose: () => void;
  calendar: DailyCalendar | null;
  onOpenDate: (date: string) => void;
  onPrevMonth: () => void;
  onNextMonth: () => void;
}) {
  const cells = useMemo(() => {
    if (!calendar) return [];
    const [y, m] = calendar.month.split("-").map(Number);
    const first = new Date(y, m - 1, 1);
    const startDay = (first.getDay() + 6) % 7; // Monday-first
    const daysInMonth = new Date(y, m, 0).getDate();
    const out: (string | null)[] = [];
    for (let i = 0; i < startDay; i++) out.push(null);
    for (let d = 1; d <= daysInMonth; d++) {
      out.push(`${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`);
    }
    return out;
  }, [calendar]);

  const monthLabel = calendar
    ? new Date(`${calendar.month}-15T12:00:00`).toLocaleDateString("en-US", { month: "long", year: "numeric" })
    : "";

  return (
    <Modal open={open} onClose={onClose} title="Daily notes">
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <button type="button" onClick={onPrevMonth} aria-label="Previous month" className="rounded-md px-2 py-1 text-text-secondary hover:bg-bg-hover">
            ←
          </button>
          <p className="text-sm font-semibold text-text-primary">{monthLabel}</p>
          <button type="button" onClick={onNextMonth} aria-label="Next month" className="rounded-md px-2 py-1 text-text-secondary hover:bg-bg-hover">
            →
          </button>
        </div>
        {calendar ? (
          <p className="flex items-center gap-1.5 text-[13px] text-text-secondary">
            <IconFlame size={15} className="text-warning" />
            <span>
              <strong className="text-text-primary">{calendar.streak}-day</strong> writing streak
            </span>
          </p>
        ) : null}
        <div className="grid grid-cols-7 gap-1 text-center">
          {["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"].map((d) => (
            <span key={d} className="py-1 text-[11px] font-medium text-text-muted">
              {d}
            </span>
          ))}
          {cells.map((c, i) =>
            c === null ? (
              <span key={i} />
            ) : (
              <button
                key={c}
                type="button"
                onClick={() => onOpenDate(c)}
                aria-label={`Open daily note ${c}`}
                className={`relative rounded-md py-1.5 text-[13px] transition-colors ${
                  calendar?.days.includes(c)
                    ? "bg-accent-soft font-semibold text-accent hover:bg-accent hover:text-white"
                    : calendar?.today === c
                      ? "border border-accent text-text-primary hover:bg-bg-hover"
                      : "text-text-secondary hover:bg-bg-hover"
                }`}
              >
                {Number(c.slice(8))}
                {calendar?.today === c ? <span className="absolute right-1 bottom-1 h-1 w-1 rounded-full bg-accent" /> : null}
              </button>
            ),
          )}
        </div>
        <p className="flex items-center gap-1.5 text-[12px] text-text-muted">
          <IconCalendar size={13} /> Click any day to open or create its daily note.
        </p>
      </div>
    </Modal>
  );
}

export function TemplatesModal({
  open,
  onClose,
  templates,
  activeNoteTitle,
  onUse,
  onCreate,
  onDelete,
}: {
  open: boolean;
  onClose: () => void;
  templates: Template[];
  activeNoteTitle: string | null;
  onUse: (templateId: string, mode: "new" | "append") => Promise<void>;
  onCreate: (name: string, body: string, category: string) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}) {
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [category, setCategory] = useState("General");
  const [body, setBody] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  const grouped = useMemo(() => {
    const map = new Map<string, Template[]>();
    for (const t of templates) {
      const arr = map.get(t.category) ?? [];
      arr.push(t);
      map.set(t.category, arr);
    }
    return [...map.entries()];
  }, [templates]);

  async function submitCreate(e: FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    await onCreate(name.trim(), body, category.trim() || "General");
    setName("");
    setBody("");
    setCategory("General");
    setCreating(false);
  }

  return (
    <Modal open={open} onClose={onClose} title="Templates" wide>
      <div className="flex flex-col gap-4">
        {templates.length === 0 && !creating ? (
          <p className="py-4 text-center text-sm text-text-muted">No templates yet. Create your first one below.</p>
        ) : null}
        {grouped.map(([cat, list]) => (
          <section key={cat}>
            <h3 className="mb-1.5 text-[11px] font-semibold tracking-wider text-text-muted uppercase">{cat}</h3>
            <ul className="flex flex-col gap-1">
              {list.map((t) => (
                <li key={t.id} className="flex items-center gap-2 rounded-md border border-border-subtle bg-bg-input px-3 py-2">
                  <IconTemplate size={16} className="shrink-0 text-accent" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-text-primary">{t.name}</span>
                    <span className="block truncate text-[12px] text-text-muted">{t.body.split("\n").find((l) => l.trim()) ?? "Empty template"}</span>
                  </span>
                  <Button
                    size="sm"
                    variant="primary"
                    loading={busyId === t.id}
                    onClick={async () => {
                      setBusyId(t.id);
                      try {
                        await onUse(t.id, "new");
                      } finally {
                        setBusyId(null);
                      }
                    }}
                  >
                    New note
                  </Button>
                  {activeNoteTitle ? (
                    <Button
                      size="sm"
                      onClick={async () => {
                        setBusyId(t.id);
                        try {
                          await onUse(t.id, "append");
                        } finally {
                          setBusyId(null);
                        }
                      }}
                    >
                      Append
                    </Button>
                  ) : null}
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={async () => {
                      await onDelete(t.id);
                    }}
                  >
                    Delete
                  </Button>
                </li>
              ))}
            </ul>
          </section>
        ))}

        {creating ? (
          <form onSubmit={submitCreate} className="flex flex-col gap-3 rounded-md border border-border-subtle bg-bg-input p-3">
            <Field label="Template name" htmlFor="tpl-name">
              <TextInput id="tpl-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Weekly review" required />
            </Field>
            <Field label="Category" htmlFor="tpl-cat">
              <TextInput id="tpl-cat" value={category} onChange={(e) => setCategory(e.target.value)} placeholder="General" />
            </Field>
            <Field label="Body (supports {{title}} and {{date}})" htmlFor="tpl-body">
              <TextArea id="tpl-body" value={body} onChange={(e) => setBody(e.target.value)} rows={6} className="font-mono text-[13px]" placeholder={"# {{title}}\n\nDate: {{date}}\n\n- "} />
            </Field>
            <div className="flex gap-2">
              <Button type="submit" variant="primary" size="sm">Save template</Button>
              <Button type="button" size="sm" variant="ghost" onClick={() => setCreating(false)}>Cancel</Button>
            </div>
          </form>
        ) : (
          <Button size="sm" onClick={() => setCreating(true)} className="self-start">
            + New template
          </Button>
        )}
      </div>
    </Modal>
  );
}

export function SettingsModal({
  open,
  onClose,
  user,
  onSave,
  onChangePassword,
}: {
  open: boolean;
  onClose: () => void;
  user: User;
  onSave: (patch: Partial<User>) => Promise<void>;
  onChangePassword: (current: string, next: string) => Promise<void>;
}) {
  const [displayName, setDisplayName] = useState(user.displayName);
  const [bio, setBio] = useState(user.bio);
  const [fontSize, setFontSize] = useState(user.editorFontSize);
  const [defaultPreview, setDefaultPreview] = useState(user.defaultPreview);
  const [dailyFolder, setDailyFolder] = useState(user.dailyFolder);
  const [currentPw, setCurrentPw] = useState("");
  const [newPw, setNewPw] = useState("");
  const [busy, setBusy] = useState(false);
  const [pwBusy, setPwBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (open) {
      const t = setTimeout(() => {
        setDisplayName(user.displayName);
        setBio(user.bio);
        setFontSize(user.editorFontSize);
        setDefaultPreview(user.defaultPreview);
        setDailyFolder(user.dailyFolder);
        setError("");
      }, 0);
      return () => clearTimeout(t);
    }
  }, [open, user]);

  async function submitProfile(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await onSave({ displayName, bio, editorFontSize: fontSize, defaultPreview, dailyFolder });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save settings.");
    } finally {
      setBusy(false);
    }
  }

  async function submitPassword(e: FormEvent) {
    e.preventDefault();
    setPwBusy(true);
    setError("");
    try {
      await onChangePassword(currentPw, newPw);
      setCurrentPw("");
      setNewPw("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not change password.");
    } finally {
      setPwBusy(false);
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Settings" wide>
      <div className="flex flex-col gap-6">
        <form onSubmit={submitProfile} className="flex flex-col gap-4">
          <Field label="Display name" htmlFor="set-name">
            <TextInput id="set-name" value={displayName} onChange={(e) => setDisplayName(e.target.value)} required />
          </Field>
          <Field label="Bio" htmlFor="set-bio" hint="Shown in your profile. Max 280 characters.">
            <TextInput id="set-bio" value={bio} onChange={(e) => setBio(e.target.value)} maxLength={280} />
          </Field>
          <Field label={`Editor font size (${fontSize}px)`} htmlFor="set-font">
            <input
              id="set-font"
              type="range"
              min={12}
              max={22}
              value={fontSize}
              onChange={(e) => setFontSize(Number(e.target.value))}
              className="w-full accent-[var(--accent)]"
            />
          </Field>
          <div className="flex items-center justify-between rounded-md border border-border-subtle bg-bg-input px-3 py-2.5">
            <div>
              <p className="text-sm font-medium text-text-primary">Open notes in preview</p>
              <p className="text-[12px] text-text-muted">Newly opened notes start in reading view.</p>
            </div>
            <Switch checked={defaultPreview} onChange={setDefaultPreview} label="Open notes in preview" />
          </div>
          <Field label="Daily notes folder" htmlFor="set-daily" hint="Folder that daily notes are created in.">
            <TextInput id="set-daily" value={dailyFolder} onChange={(e) => setDailyFolder(e.target.value)} />
          </Field>
          {error ? <p role="alert" className="text-[13px] text-danger">{error}</p> : null}
          <div>
            <Button type="submit" variant="primary" loading={busy}>Save settings</Button>
          </div>
        </form>

        <form onSubmit={submitPassword} className="flex flex-col gap-3 border-t border-border-subtle pt-4">
          <h3 className="text-sm font-semibold text-text-primary">Change password</h3>
          <Field label="Current password" htmlFor="set-cur">
            <TextInput id="set-cur" type="password" value={currentPw} onChange={(e) => setCurrentPw(e.target.value)} autoComplete="current-password" required />
          </Field>
          <Field label="New password" htmlFor="set-new" hint="At least 8 characters, with a letter and a number.">
            <TextInput id="set-new" type="password" value={newPw} onChange={(e) => setNewPw(e.target.value)} autoComplete="new-password" required />
          </Field>
          <div>
            <Button type="submit" loading={pwBusy}>Update password</Button>
          </div>
        </form>
      </div>
    </Modal>
  );
}

export function CaptureModal({
  open,
  onClose,
  onCapture,
}: {
  open: boolean;
  onClose: () => void;
  onCapture: (text: string) => Promise<void>;
}) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!text.trim()) return;
    setBusy(true);
    try {
      await onCapture(text.trim());
      setText("");
      onClose();
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Quick capture">
      <form onSubmit={submit} className="flex flex-col gap-3">
        <Field label="Capture to Inbox" htmlFor="capture-text" hint="Appends a dated line to your Inbox note.">
          <TextArea id="capture-text" value={text} onChange={(e) => setText(e.target.value)} rows={3} placeholder="A thought worth keeping…" autoFocus />
        </Field>
        <div className="flex gap-2">
          <Button type="submit" variant="primary" loading={busy} disabled={!text.trim()}>Capture</Button>
          <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
        </div>
      </form>
    </Modal>
  );
}

export function HelpModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const rows: [string, string][] = [
    ["Ctrl / Cmd + K", "Quick search"],
    ["Ctrl / Cmd + N", "New note"],
    ["Ctrl / Cmd + Shift + G", "Open graph view"],
    ["Ctrl / Cmd + Shift + N", "Quick capture"],
    ["Esc", "Close dialog or menu"],
    ["[[Note title]]", "Wikilink to another note"],
    ["![[Note title]]", "Embed a note inline"],
    ["#tag", "Tag the note"],
  ];
  return (
    <Modal open={open} onClose={onClose} title="Keyboard shortcuts & syntax">
      <ul className="flex flex-col gap-2">
        {rows.map(([k, desc]) => (
          <li key={k} className="flex items-center justify-between gap-3 text-sm">
            <span className="text-text-secondary">{desc}</span>
            <span className="rounded border border-border-strong bg-bg-input px-2 py-0.5 font-mono text-[12px] text-text-primary">{k}</span>
          </li>
        ))}
      </ul>
      <p className="mt-4 text-[12px] leading-relaxed text-text-muted">
        Mindvault is an independent reference implementation inspired by Obsidian. All data is fictional and stored locally.
      </p>
    </Modal>
  );
}

export function VaultPicker({
  open,
  onClose,
  boards,
  onOpenBoard,
  onCreateBoard,
}: {
  open: boolean;
  onClose: () => void;
  boards: CanvasBoard[];
  onOpenBoard: (id: string) => void;
  onCreateBoard: (name: string) => Promise<void>;
}) {
  const [name, setName] = useState("");
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    await onCreateBoard(name.trim());
    setName("");
  }
  return (
    <Modal open={open} onClose={onClose} title="Canvas boards">
      <div className="flex flex-col gap-3">
        {boards.length === 0 ? (
          <p className="py-2 text-sm text-text-muted">No canvas boards yet. Create one to sketch ideas spatially.</p>
        ) : (
          <ul className="flex flex-col gap-1">
            {boards.map((b) => (
              <li key={b.id}>
                <button
                  type="button"
                  onClick={() => {
                    onOpenBoard(b.id);
                    onClose();
                  }}
                  className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-sm text-text-primary transition-colors hover:bg-bg-hover"
                >
                  <IconTemplate size={15} className="text-accent" />
                  <span className="flex-1 truncate">{b.name}</span>
                  <span className="text-[12px] text-text-muted">{b.nodes.length} nodes</span>
                </button>
              </li>
            ))}
          </ul>
        )}
        <form onSubmit={submit} className="flex gap-2 border-t border-border-subtle pt-3">
          <TextInput value={name} onChange={(e) => setName(e.target.value)} placeholder="New board name…" aria-label="New board name" />
          <Button type="submit" variant="primary" disabled={!name.trim()}>Create</Button>
        </form>
      </div>
    </Modal>
  );
}

const SOURCE_LABELS: Record<NoteRevision["source"], string> = {
  edit: "Edit",
  restore: "Restore",
  template: "Template",
  capture: "Quick capture",
};

export function HistoryModal({
  open,
  onClose,
  noteTitle,
  revisions,
  loading,
  onRestore,
}: {
  open: boolean;
  onClose: () => void;
  noteTitle: string;
  revisions: NoteRevision[];
  loading: boolean;
  onRestore: (revisionId: string) => Promise<void>;
}) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      const t = setTimeout(() => {
        setSelectedId(revisions[0]?.id ?? null);
        setConfirmId(null);
      }, 0);
      return () => clearTimeout(t);
    }
  }, [open, revisions]);

  const selected = revisions.find((r) => r.id === selectedId) ?? revisions[0] ?? null;

  return (
    <Modal open={open} onClose={onClose} title={`History — ${noteTitle}`} wide>
      <div className="flex flex-col gap-3">
        <p className="text-[13px] text-text-muted">
          Every edit keeps the previous version (up to 50 per note). Restoring snapshots the current
          version first, so a restore is itself undoable.
        </p>
        {loading ? (
          <p className="py-6 text-center text-sm text-text-muted">Loading history…</p>
        ) : revisions.length === 0 ? (
          <p className="py-6 text-center text-sm text-text-muted">
            No revisions yet. Edit this note and the previous version will appear here.
          </p>
        ) : (
          <div className="flex gap-3">
            <ul className="mv-scroll flex max-h-[52vh] w-52 shrink-0 flex-col gap-1 overflow-y-auto" aria-label="Revisions">
              {revisions.map((r) => (
                <li key={r.id}>
                  <button
                    type="button"
                    onClick={() => setSelectedId(r.id)}
                    aria-pressed={selected?.id === r.id}
                    className={`w-full rounded-md px-2.5 py-2 text-left transition-colors ${
                      selected?.id === r.id ? "bg-accent-soft text-accent" : "text-text-secondary hover:bg-bg-hover"
                    }`}
                  >
                    <span className="block text-[13px] font-medium">
                      {new Date(r.createdAt).toLocaleString(undefined, {
                        month: "short",
                        day: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                    <span className="block text-[12px] text-text-muted">
                      {SOURCE_LABELS[r.source]} · {r.title}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
            <div className="flex min-w-0 flex-1 flex-col gap-2">
              {selected ? (
                <>
                  <pre className="mv-scroll max-h-[44vh] flex-1 overflow-y-auto rounded-md border border-border-subtle bg-bg-input p-3 font-mono text-[12px] whitespace-pre-wrap text-text-primary">
                    {selected.body || "(empty body)"}
                  </pre>
                  {confirmId === selected.id ? (
                    <div className="flex items-center gap-2">
                      <span className="flex-1 text-[13px] text-text-secondary">Restore this version? The current version is kept as a new revision.</span>
                      <Button
                        size="sm"
                        variant="primary"
                        loading={busyId === selected.id}
                        onClick={async () => {
                          setBusyId(selected.id);
                          try {
                            await onRestore(selected.id);
                            setConfirmId(null);
                          } finally {
                            setBusyId(null);
                          }
                        }}
                      >
                        Restore
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => setConfirmId(null)}>
                        Cancel
                      </Button>
                    </div>
                  ) : (
                    <div>
                      <Button size="sm" variant="primary" onClick={() => setConfirmId(selected.id)}>
                        Restore this version
                      </Button>
                    </div>
                  )}
                </>
              ) : null}
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}

export function FolderSelect({
  id,
  label,
  value,
  onChange,
  folders,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  folders: { id: string; name: string; parentId: string | null }[];
}) {
  const options = useMemo(() => {
    const byParent = new Map<string | null, typeof folders>();
    for (const f of folders) {
      const arr = byParent.get(f.parentId) ?? [];
      arr.push(f);
      byParent.set(f.parentId, arr);
    }
    const out: { id: string; label: string }[] = [];
    const walk = (parent: string | null, depth: number) => {
      for (const f of byParent.get(parent) ?? []) {
        out.push({ id: f.id, label: `${"— ".repeat(depth)}${f.name}` });
        walk(f.id, depth + 1);
      }
    };
    walk(null, 0);
    return out;
  }, [folders]);

  return (
    <Field label={label} htmlFor={id}>
      <Select id={id} value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">Vault root</option>
        {options.map((o) => (
          <option key={o.id} value={o.id}>
            {o.label}
          </option>
        ))}
      </Select>
    </Field>
  );
}

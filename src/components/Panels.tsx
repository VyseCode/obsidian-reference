"use client";

import { useMemo } from "react";
import type { HealthPanel, LinkInfo, Note, TagCount } from "@/components/types";
import { extractHeadings } from "@/lib/markdown";
import { Badge, EmptyState } from "@/components/ui/primitives";
import { IconAlert, IconBacklink, IconFilePlus, IconHealth, IconLink, IconOutline, IconTag } from "@/components/icons";

export function BacklinksPanel({
  links,
  loading,
  onOpenNote,
  onCreateUnresolved,
}: {
  links: LinkInfo | null;
  loading: boolean;
  onOpenNote: (id: string) => void;
  onCreateUnresolved: (title: string) => void;
}) {
  if (loading) return <p className="px-3 py-4 text-[13px] text-text-muted">Loading links…</p>;
  if (!links) {
    return (
      <EmptyState
        icon={<IconBacklink size={30} />}
        title="No note open"
        body="Open a note to see what links to it and what it links to."
      />
    );
  }
  return (
    <div className="flex flex-col gap-4 px-3 py-3">
      <section>
        <h3 className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-text-muted uppercase">
          <IconBacklink size={13} /> Backlinks ({links.backlinks.length})
        </h3>
        {links.backlinks.length === 0 ? (
          <p className="text-[13px] text-text-muted">No other notes link here yet.</p>
        ) : (
          <ul className="flex flex-col gap-1">
            {links.backlinks.map((b) => (
              <li key={b.id}>
                <button
                  type="button"
                  onClick={() => onOpenNote(b.id)}
                  className="w-full rounded-md px-2 py-1.5 text-left transition-colors hover:bg-bg-hover"
                >
                  <span className="block truncate text-[13px] font-medium text-accent">{b.title}</span>
                  <span className="block truncate text-[12px] text-text-muted">{b.excerpt}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <h3 className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-text-muted uppercase">
          <IconLink size={13} /> Outgoing ({links.outgoing.length})
        </h3>
        {links.outgoing.length === 0 ? (
          <p className="text-[13px] text-text-muted">This note has no wikilinks. Try [[linking]] one.</p>
        ) : (
          <ul className="flex flex-col gap-1">
            {links.outgoing.map((o, i) => (
              <li key={`${o.target}-${i}`}>
                {o.resolvedId ? (
                  <button
                    type="button"
                    onClick={() => onOpenNote(o.resolvedId!)}
                    className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-[13px] text-accent transition-colors hover:bg-bg-hover"
                  >
                    <span className="truncate">{o.title ?? o.target}</span>
                    {o.embed ? <Badge tone="accent">embed</Badge> : null}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onCreateUnresolved(o.target)}
                    title="Create this note"
                    className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-[13px] text-danger transition-colors hover:bg-danger/10"
                  >
                    <span className="truncate">{o.target}</span>
                    <span className="ml-auto inline-flex items-center gap-1 text-[11px]"><IconFilePlus size={12} /> create</span>
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

export function TagsPanel({
  tags,
  activeTag,
  onSelectTag,
}: {
  tags: TagCount[];
  activeTag: string | null;
  onSelectTag: (tag: string | null) => void;
}) {
  if (tags.length === 0) {
    return (
      <EmptyState
        icon={<IconTag size={30} />}
        title="No tags yet"
        body="Add #tags anywhere in a note and they will collect here."
      />
    );
  }
  return (
    <div className="flex flex-col gap-0.5 px-2 py-2">
      {tags.map((t) => (
        <button
          key={t.tag}
          type="button"
          onClick={() => onSelectTag(activeTag === t.tag ? null : t.tag)}
          aria-pressed={activeTag === t.tag}
          className={`flex items-center gap-2 rounded-md px-2 py-1.5 text-left text-[13px] transition-colors ${
            activeTag === t.tag ? "bg-accent-soft text-accent" : "text-text-secondary hover:bg-bg-hover hover:text-text-primary"
          }`}
        >
          <IconTag size={14} />
          <span className="flex-1 truncate">#{t.tag}</span>
          <span className="text-[12px] text-text-muted">{t.count}</span>
        </button>
      ))}
    </div>
  );
}

export function OutlinePanel({ note }: { note: Note | null }) {
  const headings = useMemo(() => (note ? extractHeadings(note.body) : []), [note]);
  if (!note) {
    return <EmptyState icon={<IconOutline size={30} />} title="No note open" body="The outline of the open note appears here." />;
  }
  if (headings.length === 0) {
    return <EmptyState icon={<IconOutline size={30} />} title="No headings" body="Add # headings to build an outline." />;
  }
  return (
    <ul className="flex flex-col gap-0.5 px-2 py-2">
      {headings.map((h, i) => (
        <li key={i} style={{ paddingLeft: `${(h.level - 1) * 14}px` }}>
          <span className={`block truncate py-1 text-[13px] ${h.level === 1 ? "font-semibold text-text-primary" : "text-text-secondary"}`}>
            {h.text}
          </span>
        </li>
      ))}
    </ul>
  );
}

export function HealthPanelView({
  health,
  loading,
  onOpenNote,
}: {
  health: HealthPanel | null;
  loading: boolean;
  onOpenNote: (id: string) => void;
}) {
  if (loading) return <p className="px-3 py-4 text-[13px] text-text-muted">Scanning the vault…</p>;
  if (!health) {
    return <EmptyState icon={<IconHealth size={30} />} title="Health unavailable" body="Link health could not be computed." />;
  }
  return (
    <div className="flex flex-col gap-4 px-3 py-3">
      <div className="grid grid-cols-3 gap-2">
        <div className="rounded-md border border-border-subtle bg-bg-input px-2 py-2 text-center">
          <p className="text-[16px] font-bold text-text-primary">{health.totalNotes}</p>
          <p className="text-[10px] tracking-wide text-text-muted uppercase">Notes</p>
        </div>
        <div className="rounded-md border border-border-subtle bg-bg-input px-2 py-2 text-center">
          <p className="text-[16px] font-bold text-text-primary">{health.totalLinks}</p>
          <p className="text-[10px] tracking-wide text-text-muted uppercase">Links</p>
        </div>
        <div className="rounded-md border border-border-subtle bg-bg-input px-2 py-2 text-center">
          <p className="text-[16px] font-bold text-danger">{health.brokenLinks.length}</p>
          <p className="text-[10px] tracking-wide text-text-muted uppercase">Broken</p>
        </div>
      </div>

      <section>
        <h3 className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-text-muted uppercase">
          <IconAlert size={13} /> Broken wikilinks ({health.brokenLinks.length})
        </h3>
        {health.brokenLinks.length === 0 ? (
          <p className="text-[13px] text-text-muted">Every wikilink resolves. Tidy vault!</p>
        ) : (
          <ul className="flex flex-col gap-1">
            {health.brokenLinks.map((b, i) => (
              <li key={i} className="rounded-md px-2 py-1.5 text-[13px] hover:bg-bg-hover">
                <button type="button" onClick={() => onOpenNote(b.fromId)} className="text-text-secondary hover:text-text-primary">
                  <span className="font-medium text-text-primary">{b.fromTitle}</span>
                  <span className="text-text-muted"> → </span>
                  <span className="text-danger">[[{b.target}]]</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <h3 className="mb-1.5 text-[11px] font-semibold tracking-wider text-text-muted uppercase">
          Orphan notes ({health.orphans.length})
        </h3>
        {health.orphans.length === 0 ? (
          <p className="text-[13px] text-text-muted">No orphans — everything is connected.</p>
        ) : (
          <ul className="flex flex-col gap-1">
            {health.orphans.map((o) => (
              <li key={o.id}>
                <button type="button" onClick={() => onOpenNote(o.id)} className="w-full truncate rounded-md px-2 py-1.5 text-left text-[13px] text-text-secondary transition-colors hover:bg-bg-hover hover:text-text-primary">
                  {o.title}
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <h3 className="mb-1.5 text-[11px] font-semibold tracking-wider text-text-muted uppercase">Most linked</h3>
        {health.mostLinked.length === 0 ? (
          <p className="text-[13px] text-text-muted">No links yet.</p>
        ) : (
          <ol className="flex flex-col gap-1">
            {health.mostLinked.map((m, i) => (
              <li key={m.id}>
                <button type="button" onClick={() => onOpenNote(m.id)} className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-[13px] transition-colors hover:bg-bg-hover">
                  <span className="w-4 text-text-muted">{i + 1}.</span>
                  <span className="flex-1 truncate text-text-secondary">{m.title}</span>
                  <Badge tone="accent">{m.inbound} in</Badge>
                </button>
              </li>
            ))}
          </ol>
        )}
      </section>

      <section>
        <h3 className="mb-1.5 text-[11px] font-semibold tracking-wider text-text-muted uppercase">Stale (30d+ untouched)</h3>
        {health.stale.length === 0 ? (
          <p className="text-[13px] text-text-muted">Nothing stale.</p>
        ) : (
          <ul className="flex flex-col gap-1">
            {health.stale.map((s) => (
              <li key={s.id}>
                <button type="button" onClick={() => onOpenNote(s.id)} className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-[13px] transition-colors hover:bg-bg-hover">
                  <span className="flex-1 truncate text-text-secondary">{s.title}</span>
                  <span className="text-[11px] text-text-muted">{s.updatedAt.slice(0, 10)}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

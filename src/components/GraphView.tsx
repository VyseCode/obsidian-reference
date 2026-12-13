"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { GraphData, GraphNode, TagCount } from "@/components/types";
import { IconFocus, IconSearch, IconZoomIn, IconZoomOut } from "@/components/icons";
import { EmptyState } from "@/components/ui/primitives";

type SimNode = GraphNode & { x: number; y: number; vx: number; vy: number };

function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function GraphView({
  data,
  tags,
  tagFilter,
  onTagFilter,
  focusId,
  onFocus,
  onOpenNote,
  loading,
}: {
  data: GraphData | null;
  tags: TagCount[];
  tagFilter: string | null;
  onTagFilter: (tag: string | null) => void;
  focusId: string | null;
  onFocus: (id: string | null) => void;
  onOpenNote: (id: string) => void;
  loading: boolean;
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [nodes, setNodes] = useState<SimNode[]>([]);
  const [hoverId, setHoverId] = useState<string | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  const [scale, setScale] = useState(1);
  const rafRef = useRef<number | null>(null);
  const reduced = useRef(false);

  useEffect(() => {
    reduced.current = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }, []);

  // seed positions when data changes
  useEffect(() => {
    if (!data) return;
    const rand = mulberry32(42);
    const w = wrapRef.current?.clientWidth ?? 900;
    const h = wrapRef.current?.clientHeight ?? 600;
    setNodes(
      data.nodes.map((n, i) => {
        const angle = (i / Math.max(1, data.nodes.length)) * Math.PI * 2;
        const radius = 60 + rand() * Math.min(w, h) * 0.32;
        return {
          ...n,
          x: w / 2 + Math.cos(angle) * radius,
          y: h / 2 + Math.sin(angle) * radius,
          vx: 0,
          vy: 0,
        };
      }),
    );
  }, [data]);

  // physics-lite loop
  useEffect(() => {
    if (reduced.current || nodes.length === 0) return;
    let alive = true;
    const edges = data?.edges ?? [];
    const tick = () => {
      if (!alive) return;
      setNodes((prev) => {
        if (prev.length === 0) return prev;
        const w = wrapRef.current?.clientWidth ?? 900;
        const h = wrapRef.current?.clientHeight ?? 600;
        const next = prev.map((n) => ({ ...n }));
        const byId = new Map(next.map((n) => [n.id, n]));
        // repulsion
        for (let i = 0; i < next.length; i++) {
          for (let j = i + 1; j < next.length; j++) {
            const a = next[i];
            const b = next[j];
            let dx = a.x - b.x;
            let dy = a.y - b.y;
            let d2 = dx * dx + dy * dy;
            if (d2 < 1) {
              dx = (Math.random() - 0.5) * 2;
              dy = (Math.random() - 0.5) * 2;
              d2 = 1;
            }
            const d = Math.sqrt(d2);
            const f = Math.min(900 / d2, 0.6);
            const ux = (dx / d) * f;
            const uy = (dy / d) * f;
            a.vx += ux;
            a.vy += uy;
            b.vx -= ux;
            b.vy -= uy;
          }
        }
        // springs
        for (const e of edges) {
          const a = byId.get(e.source);
          const b = byId.get(e.target);
          if (!a || !b) continue;
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const d = Math.max(1, Math.hypot(dx, dy));
          const f = ((d - 150) / d) * 0.012;
          a.vx += dx * f;
          a.vy += dy * f;
          b.vx -= dx * f;
          b.vy -= dy * f;
        }
        // center gravity + integrate
        for (const n of next) {
          if (n.id === dragId) continue;
          n.vx += (w / 2 - n.x) * 0.0012;
          n.vy += (h / 2 - n.y) * 0.0012;
          n.vx *= 0.82;
          n.vy *= 0.82;
          n.x += n.vx;
          n.y += n.vy;
        }
        return next;
      });
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => {
      alive = false;
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [data, dragId, nodes.length]);

  const neighbors = useMemo(() => {
    const set = new Set<string>();
    if (!hoverId || !data) return set;
    set.add(hoverId);
    for (const e of data.edges) {
      if (e.source === hoverId) set.add(e.target);
      if (e.target === hoverId) set.add(e.source);
    }
    return set;
  }, [hoverId, data]);

  const byId = useMemo(() => new Map(nodes.map((n) => [n.id, n])), [nodes]);
  const filteredNodes = nodes;

  function onPointerDown(e: React.PointerEvent, id: string) {
    (e.target as Element).setPointerCapture?.(e.pointerId);
    setDragId(id);
  }
  function onPointerMove(e: React.PointerEvent) {
    if (!dragId || !wrapRef.current) return;
    const rect = wrapRef.current.getBoundingClientRect();
    const x = (e.clientX - rect.left) / scale;
    const y = (e.clientY - rect.top) / scale;
    setNodes((prev) => prev.map((n) => (n.id === dragId ? { ...n, x, y, vx: 0, vy: 0 } : n)));
  }
  function onPointerUp(id: string) {
    if (dragId === id) setDragId(null);
  }

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center text-sm text-text-muted" role="status">
        Loading graph…
      </div>
    );
  }
  if (!data || data.nodes.length === 0) {
    return (
      <div className="flex h-full items-center justify-center">
        <EmptyState
          icon={<IconSearch size={36} />}
          title="No notes to graph yet"
          body={tagFilter ? `No notes carry #${tagFilter}. Try another tag.` : "Create a note and link it with [[wikilinks]] to see the graph grow."}
        />
      </div>
    );
  }

  return (
    <div className="relative flex h-full flex-col">
      <div className="flex flex-wrap items-center gap-2 border-b border-border-subtle px-3 py-2">
        <span className="text-[13px] font-medium text-text-secondary">
          Graph <span className="text-text-muted">· {data.nodes.length} notes · {data.edges.length} links</span>
        </span>
        <select
          aria-label="Filter graph by tag"
          value={tagFilter ?? ""}
          onChange={(e) => onTagFilter(e.target.value || null)}
          className="h-7 rounded-md border border-border-subtle bg-bg-input px-2 text-[13px] text-text-primary"
        >
          <option value="">All tags</option>
          {tags.map((t) => (
            <option key={t.tag} value={t.tag}>
              #{t.tag} ({t.count})
            </option>
          ))}
        </select>
        {focusId ? (
          <button type="button" onClick={() => onFocus(null)} className="inline-flex items-center gap-1 rounded-md bg-accent-soft px-2 py-1 text-[12px] font-medium text-accent hover:bg-accent hover:text-white">
            <IconFocus size={13} /> Focused — clear
          </button>
        ) : null}
        <div className="ml-auto flex items-center gap-1">
          <button type="button" aria-label="Zoom out" onClick={() => setScale((s) => Math.max(0.4, s - 0.15))} className="rounded-md p-1.5 text-text-secondary hover:bg-bg-hover">
            <IconZoomOut size={16} />
          </button>
          <button type="button" aria-label="Zoom in" onClick={() => setScale((s) => Math.min(2.5, s + 0.15))} className="rounded-md p-1.5 text-text-secondary hover:bg-bg-hover">
            <IconZoomIn size={16} />
          </button>
        </div>
      </div>

      <div
        ref={wrapRef}
        className="relative min-h-0 flex-1 touch-none overflow-hidden bg-bg-app"
        onPointerMove={onPointerMove}
        onPointerUp={() => setDragId(null)}
        role="img"
        aria-label={`Graph of ${data.nodes.length} notes and ${data.edges.length} links`}
      >
        <svg className="h-full w-full" style={{ transform: `scale(${scale})`, transformOrigin: "center" }}>
          {(data.edges ?? []).map((e, i) => {
            const a = byId.get(e.source);
            const b = byId.get(e.target);
            if (!a || !b) return null;
            const dim = hoverId && (!neighbors.has(a.id) || !neighbors.has(b.id));
            return (
              <line
                key={i}
                x1={a.x}
                y1={a.y}
                x2={b.x}
                y2={b.y}
                stroke={dim ? "rgba(255,255,255,0.05)" : "rgba(168,130,255,0.45)"}
                strokeWidth={hoverId && neighbors.has(a.id) && neighbors.has(b.id) ? 2 : 1.2}
              />
            );
          })}
          {filteredNodes.map((n) => {
            const r = 4 + Math.min(10, n.degree * 1.6);
            const dim = hoverId ? !neighbors.has(n.id) : false;
            const isHover = hoverId === n.id;
            return (
              <g
                key={n.id}
                transform={`translate(${n.x},${n.y})`}
                style={{ cursor: "grab", opacity: dim ? 0.25 : 1 }}
                onPointerDown={(e) => onPointerDown(e, n.id)}
                onPointerUp={() => onPointerUp(n.id)}
                onMouseEnter={() => setHoverId(n.id)}
                onMouseLeave={() => setHoverId(null)}
                onDoubleClick={() => onOpenNote(n.id)}
                onClick={() => {
                  if (dragId === null) onFocus(n.id);
                }}
              >
                <circle r={r + 4} fill="transparent" />
                <circle
                  r={r}
                  fill={n.isDaily ? "var(--warning)" : "var(--accent)"}
                  stroke={isHover ? "#fff" : "transparent"}
                  strokeWidth={isHover ? 2 : 0}
                />
                <text
                  y={-r - 6}
                  textAnchor="middle"
                  fontSize={isHover ? 13 : 11}
                  fontWeight={isHover ? 650 : 500}
                  fill={isHover ? "var(--text-primary)" : "var(--text-secondary)"}
                  style={{ pointerEvents: "none", userSelect: "none" }}
                >
                  {n.title.length > 26 ? `${n.title.slice(0, 26)}…` : n.title}
                </text>
              </g>
            );
          })}
        </svg>
        <p className="pointer-events-none absolute bottom-2 left-3 text-[11px] text-text-muted">
          Drag nodes · click to focus neighborhood · double-click to open
        </p>
      </div>
    </div>
  );
}

"use client";

import { useEffect, useRef, useState } from "react";
import type { CanvasBoard, CanvasNode, NoteSummary } from "@/components/types";
import { IconCanvas, IconFilePlus, IconLink, IconPlus, IconTrash } from "@/components/icons";
import { Button, EmptyState } from "@/components/ui/primitives";

function newId(): string {
  const hex = "0123456789abcdef";
  let s = "";
  for (let i = 0; i < 24; i++) s += hex[Math.floor(Math.random() * 16)];
  return s;
}

export function CanvasView({
  board,
  summaries,
  onSave,
  onOpenNote,
  onDeleteBoard,
}: {
  board: CanvasBoard;
  summaries: NoteSummary[];
  onSave: (boardId: string, patch: { nodes: CanvasNode[]; edges: { fromNodeId: string; toNodeId: string; label?: string }[] }) => Promise<void>;
  onOpenNote: (id: string) => void;
  onDeleteBoard: (id: string) => void;
}) {
  const [nodes, setNodes] = useState<CanvasNode[]>(board.nodes);
  const [edges, setEdges] = useState(board.edges.map((e) => ({ fromNodeId: e.fromNodeId, toNodeId: e.toNodeId, label: e.label })));
  const [dragId, setDragId] = useState<string | null>(null);
  const [linkFrom, setLinkFrom] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [newText, setNewText] = useState("");
  const [pickNoteId, setPickNoteId] = useState("");
  const wrapRef = useRef<HTMLDivElement>(null);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const t = setTimeout(() => {
      setNodes(board.nodes);
      setEdges(board.edges.map((e) => ({ fromNodeId: e.fromNodeId, toNodeId: e.toNodeId, label: e.label })));
    }, 0);
    return () => clearTimeout(t);
  }, [board.id, board.updatedAt]); // eslint-disable-line react-hooks/exhaustive-deps

  function scheduleSave(nextNodes: CanvasNode[], nextEdges: typeof edges) {
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      onSave(board.id, { nodes: nextNodes, edges: nextEdges }).catch(() => undefined);
    }, 600);
  }

  function addTextNode() {
    const text = newText.trim();
    if (!text) return;
    const node: CanvasNode = { id: newId(), kind: "text", noteId: null, text, x: 60 + ((nodes.length * 53) % 240), y: 60 + ((nodes.length * 37) % 180), w: 220, h: 90 };
    const next = [...nodes, node];
    setNodes(next);
    setNewText("");
    scheduleSave(next, edges);
  }

  function addNoteNode() {
    if (!pickNoteId) return;
    const node: CanvasNode = { id: newId(), kind: "note", noteId: pickNoteId, text: "", x: 60 + ((nodes.length * 71) % 280), y: 60 + ((nodes.length * 43) % 200), w: 230, h: 110 };
    const next = [...nodes, node];
    setNodes(next);
    setPickNoteId("");
    scheduleSave(next, edges);
  }

  function deleteNode(id: string) {
    const nextNodes = nodes.filter((n) => n.id !== id);
    const nextEdges = edges.filter((e) => e.fromNodeId !== id && e.toNodeId !== id);
    setNodes(nextNodes);
    setEdges(nextEdges);
    setSelected(null);
    scheduleSave(nextNodes, nextEdges);
  }

  function onNodePointerDown(e: React.PointerEvent, id: string) {
    if (linkFrom) {
      if (linkFrom !== id) {
        const nextEdges = [...edges, { fromNodeId: linkFrom, toNodeId: id, label: "" }];
        setEdges(nextEdges);
        scheduleSave(nodes, nextEdges);
      }
      setLinkFrom(null);
      return;
    }
    (e.target as Element).setPointerCapture?.(e.pointerId);
    setDragId(id);
    setSelected(id);
  }

  function onPointerMove(e: React.PointerEvent) {
    if (!dragId || !wrapRef.current) return;
    const rect = wrapRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left - 110;
    const y = e.clientY - rect.top - 30;
    setNodes((prev) => prev.map((n) => (n.id === dragId ? { ...n, x, y } : n)));
  }

  function onPointerUp() {
    if (dragId) {
      setDragId(null);
      scheduleSave(nodes, edges);
    }
  }

  const byId = new Map(nodes.map((n) => [n.id, n]));
  const titleOf = (noteId: string | null) => summaries.find((s) => s.id === noteId)?.title ?? "Missing note";
  const excerptOf = (noteId: string | null) => summaries.find((s) => s.id === noteId)?.excerpt ?? "";

  return (
    <div className="flex h-full flex-col">
      <div className="flex flex-wrap items-center gap-2 border-b border-border-subtle px-3 py-2">
        <span className="text-[13px] font-medium text-text-secondary">{board.name}</span>
        <span className="text-[12px] text-text-muted">{nodes.length} nodes · {edges.length} edges</span>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <input
            value={newText}
            onChange={(e) => setNewText(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && addTextNode()}
            placeholder="Card text…"
            aria-label="New card text"
            className="h-8 w-40 rounded-md border border-border-subtle bg-bg-input px-2.5 text-[13px] text-text-primary placeholder:text-text-muted focus:border-accent focus:outline-none"
          />
          <Button size="sm" onClick={addTextNode} disabled={!newText.trim()}>
            <IconPlus size={14} /> Card
          </Button>
          <select
            value={pickNoteId}
            onChange={(e) => setPickNoteId(e.target.value)}
            aria-label="Pick a note to add"
            className="h-8 max-w-[180px] rounded-md border border-border-subtle bg-bg-input px-2 text-[13px] text-text-primary"
          >
            <option value="">Add note…</option>
            {summaries.map((s) => (
              <option key={s.id} value={s.id}>
                {s.title}
              </option>
            ))}
          </select>
          <Button size="sm" onClick={addNoteNode} disabled={!pickNoteId}>
            <IconFilePlus size={14} /> Note
          </Button>
          <Button size="sm" variant="ghost" onClick={() => onDeleteBoard(board.id)}>
            <IconTrash size={14} /> Delete board
          </Button>
        </div>
      </div>

      {linkFrom ? (
        <p className="border-b border-border-subtle bg-accent-soft px-3 py-1.5 text-[12px] text-accent" role="status">
          Linking… click a target card to connect, or press the link button again to cancel.
        </p>
      ) : null}

      <div
        ref={wrapRef}
        className="relative min-h-0 flex-1 overflow-hidden bg-bg-app"
        style={{
          backgroundImage: "radial-gradient(rgba(255,255,255,0.09) 1px, transparent 1px)",
          backgroundSize: "22px 22px",
        }}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerDown={() => setSelected(null)}
      >
        {nodes.length === 0 ? (
          <div className="flex h-full items-center justify-center">
            <EmptyState
              icon={<IconCanvas size={36} />}
              title="This canvas is empty"
              body="Add a text card or attach a note, then link cards together to sketch ideas spatially."
            />
          </div>
        ) : (
          <>
            <svg className="pointer-events-none absolute inset-0 h-full w-full">
              {edges.map((e, i) => {
                const a = byId.get(e.fromNodeId);
                const b = byId.get(e.toNodeId);
                if (!a || !b) return null;
                return (
                  <line
                    key={i}
                    x1={a.x + a.w / 2}
                    y1={a.y + a.h / 2}
                    x2={b.x + b.w / 2}
                    y2={b.y + b.h / 2}
                    stroke="rgba(168,130,255,0.55)"
                    strokeWidth={1.6}
                  />
                );
              })}
            </svg>
            {nodes.map((n) => (
              <div
                key={n.id}
                className={`absolute rounded-lg border bg-bg-raised shadow-lg ${selected === n.id ? "border-accent" : "border-border-strong"}`}
                style={{ left: n.x, top: n.y, width: n.w, minHeight: n.h, cursor: dragId === n.id ? "grabbing" : "grab" }}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onNodePointerDown(e, n.id);
                }}
              >
                <div className="flex items-center gap-1 border-b border-border-subtle px-2.5 py-1.5">
                  <span className="flex-1 truncate text-[12px] font-semibold text-text-primary">
                    {n.kind === "note" ? titleOf(n.noteId) : "Card"}
                  </span>
                  <button
                    type="button"
                    aria-label={linkFrom === n.id ? "Cancel linking" : "Link this card"}
                    title="Link this card to another"
                    onClick={(e) => {
                      e.stopPropagation();
                      setLinkFrom(linkFrom === n.id ? null : n.id);
                    }}
                    className={`rounded p-1 ${linkFrom === n.id ? "bg-accent text-white" : "text-text-muted hover:bg-bg-hover hover:text-text-primary"}`}
                  >
                    <IconLink size={13} />
                  </button>
                  <button
                    type="button"
                    aria-label="Delete card"
                    onClick={(e) => {
                      e.stopPropagation();
                      deleteNode(n.id);
                    }}
                    className="rounded p-1 text-text-muted hover:bg-danger/10 hover:text-danger"
                  >
                    <IconTrash size={13} />
                  </button>
                </div>
                <div className="px-2.5 py-2 text-[13px] leading-snug text-text-secondary">
                  {n.kind === "note" ? (
                    <>
                      <p className="line-clamp-3">{excerptOf(n.noteId) || "Empty note."}</p>
                      {n.noteId ? (
                        <button type="button" className="mt-1.5 text-[12px] font-medium text-accent hover:underline" onClick={() => onOpenNote(n.noteId!)}>
                          Open note
                        </button>
                      ) : null}
                    </>
                  ) : (
                    <p className="whitespace-pre-wrap">{n.text}</p>
                  )}
                </div>
              </div>
            ))}
          </>
        )}
      </div>
    </div>
  );
}

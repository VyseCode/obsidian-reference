"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { api, ClientError } from "@/components/api";
import type {
  CanvasBoard,
  DailyCalendar,
  Folder,
  GraphData,
  HealthPanel,
  LinkInfo,
  Note,
  NoteRevision,
  NoteSummary,
  TagCount,
  Template,
  Tree,
  User,
  Vault,
} from "@/components/types";
import { AuthScreen } from "@/components/AuthScreen";
import { Editor } from "@/components/Editor";
import { GraphView } from "@/components/GraphView";
import { CanvasView } from "@/components/CanvasView";
import { BacklinksPanel, HealthPanelView, OutlinePanel, TagsPanel } from "@/components/Panels";
import {
  CaptureModal,
  DailyModal,
  FolderSelect,
  HelpModal,
  HistoryModal,
  SearchModal,
  SettingsModal,
  TemplatesModal,
  VaultPicker,
} from "@/components/Modals";
import { Avatar, Button, EmptyState, Field, IconButton, Menu, MenuItem, Modal, Skeleton, TextInput, Toasts, type ToastItem } from "@/components/ui/primitives";
import {
  IconCalendar,
  IconCanvas,
  IconChevronDown,
  IconChevronRight,
  IconDots,
  IconEdit,
  IconFilePlus,
  IconFiles,
  IconFolder,
  IconFolderPlus,
  IconGraph,
  IconHealth,
  IconHelp,
  IconLink,
  IconLogout,
  IconOutline,
  IconPanelLeft,
  IconPanelRight,
  IconPlus,
  IconSearch,
  IconSettings,
  IconTag,
  IconTemplate,
  IconTrash,
  IconVault,
  IconX,
  IconZap,
} from "@/components/icons";

type View = "note" | "graph" | "canvas";
type RightTab = "links" | "tags" | "outline" | "health";

function toastError(setToasts: React.Dispatch<React.SetStateAction<ToastItem[]>>, err: unknown, fallback: string) {
  const message = err instanceof ClientError ? err.message : fallback;
  const id = Date.now() + Math.random();
  setToasts((t) => [...t.slice(-3), { id, kind: "error", message }]);
}

export function MindvaultApp() {
  const [user, setUser] = useState<User | null>(null);
  const [booting, setBooting] = useState(true);
  const [vaults, setVaults] = useState<Vault[]>([]);
  const [vaultId, setVaultId] = useState<string | null>(null);
  const [tree, setTree] = useState<Tree | null>(null);
  const [treeLoading, setTreeLoading] = useState(false);
  const [openNotes, setOpenNotes] = useState<Note[]>([]);
  const [activeNoteId, setActiveNoteId] = useState<string | null>(null);
  const [view, setView] = useState<View>("note");
  const [rightTab, setRightTab] = useState<RightTab>("links");
  const [links, setLinks] = useState<LinkInfo | null>(null);
  const [linksLoading, setLinksLoading] = useState(false);
  const [tags, setTags] = useState<TagCount[]>([]);
  const [activeTag, setActiveTag] = useState<string | null>(null);
  const [health, setHealth] = useState<HealthPanel | null>(null);
  const [healthLoading, setHealthLoading] = useState(false);
  const [graph, setGraph] = useState<GraphData | null>(null);
  const [graphLoading, setGraphLoading] = useState(false);
  const [graphTag, setGraphTag] = useState<string | null>(null);
  const [graphFocus, setGraphFocus] = useState<string | null>(null);
  const [templates, setTemplates] = useState<Template[]>([]);
  const [boards, setBoards] = useState<CanvasBoard[]>([]);
  const [activeBoardId, setActiveBoardId] = useState<string | null>(null);
  const [calendar, setCalendar] = useState<DailyCalendar | null>(null);
  const [calendarMonth, setCalendarMonth] = useState<string | null>(null);

  const [leftOpen, setLeftOpen] = useState(true);
  const [rightOpen, setRightOpen] = useState(true);
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const [searchOpen, setSearchOpen] = useState(false);
  const [dailyOpen, setDailyOpen] = useState(false);
  const [templatesOpen, setTemplatesOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [captureOpen, setCaptureOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [historyNoteId, setHistoryNoteId] = useState<string | null>(null);
  const [revisions, setRevisions] = useState<NoteRevision[]>([]);
  const [revisionsLoading, setRevisionsLoading] = useState(false);
  const [canvasPickerOpen, setCanvasPickerOpen] = useState(false);
  const [vaultMenuOpen, setVaultMenuOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [newNoteOpen, setNewNoteOpen] = useState(false);
  const [newFolderOpen, setNewFolderOpen] = useState(false);
  const [newVaultOpen, setNewVaultOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<{ kind: "note" | "folder" | "vault" | "board"; id: string; label: string } | null>(null);

  const toast = useCallback((message: string, kind: ToastItem["kind"] = "success") => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t.slice(-3), { id, kind, message }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4200);
  }, []);

  const activeNote = openNotes.find((n) => n.id === activeNoteId) ?? null;
  const activeBoard = boards.find((b) => b.id === activeBoardId) ?? null;
  const summaries = useMemo(() => tree?.notes ?? [], [tree]);
  const folders = useMemo(() => tree?.folders ?? [], [tree]);

  /* ---------- boot ---------- */
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const data = await api.get<{ user: User | null }>("/api/auth/me");
        if (cancelled) return;
        if (data.user) setUser(data.user);
      } catch {
        /* stay logged out */
      } finally {
        if (!cancelled) setBooting(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const loadVaults = useCallback(async () => {
    const data = await api.get<{ vaults: Vault[] }>("/api/vaults");
    setVaults(data.vaults);
    return data.vaults;
  }, []);

  const loadTree = useCallback(async (vid: string) => {
    setTreeLoading(true);
    try {
      const data = await api.get<Tree>(`/api/vaults/${vid}`);
      setTree(data);
    } catch (err) {
      toastError(setToasts, err, "Could not load the vault.");
    } finally {
      setTreeLoading(false);
    }
  }, []);

  const loadTags = useCallback(
    async (vid: string) => {
      try {
        const data = await api.get<{ tags: TagCount[] }>(`/api/tags?vaultId=${vid}`);
        setTags(data.tags);
      } catch {
        setTags([]);
      }
    },
    [],
  );

  const loadHealth = useCallback(async (vid: string) => {
    setHealthLoading(true);
    try {
      const data = await api.get<HealthPanel>(`/api/health-panel?vaultId=${vid}`);
      setHealth(data);
    } catch {
      setHealth(null);
    } finally {
      setHealthLoading(false);
    }
  }, []);

  const loadTemplates = useCallback(async (vid: string) => {
    try {
      const data = await api.get<{ templates: Template[] }>(`/api/templates?vaultId=${vid}`);
      setTemplates(data.templates);
    } catch {
      setTemplates([]);
    }
  }, []);

  const loadBoards = useCallback(async (vid: string) => {
    try {
      const data = await api.get<{ canvases: CanvasBoard[] }>(`/api/canvas?vaultId=${vid}`);
      setBoards(data.canvases);
    } catch {
      setBoards([]);
    }
  }, []);

  const loadCalendar = useCallback(
    async (vid: string, month?: string) => {
      try {
        const qs = month ? `&month=${month}` : "";
        const data = await api.get<DailyCalendar>(`/api/daily?vaultId=${vid}${qs}`);
        setCalendar(data);
        setCalendarMonth(data.month);
      } catch {
        setCalendar(null);
      }
    },
    [],
  );

  const loadGraph = useCallback(
    async (vid: string, tag: string | null, focus: string | null) => {
      setGraphLoading(true);
      try {
        const params = new URLSearchParams({ vaultId: vid });
        if (tag) params.set("tag", tag);
        if (focus) params.set("focus", focus);
        const data = await api.get<GraphData>(`/api/graph?${params.toString()}`);
        setGraph(data);
      } catch {
        setGraph(null);
      } finally {
        setGraphLoading(false);
      }
    },
    [],
  );

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    (async () => {
      const list = await loadVaults().catch(() => [] as Vault[]);
      if (cancelled || list.length === 0) return;
      setVaultId(list[0].id);
    })();
    return () => {
      cancelled = true;
    };
  }, [user, loadVaults]);

  useEffect(() => {
    if (!vaultId) return;
    let cancelled = false;
    const t = setTimeout(() => {
      if (cancelled) return;
      loadTree(vaultId);
      loadTags(vaultId);
      loadTemplates(vaultId);
      loadBoards(vaultId);
      loadCalendar(vaultId);
      setActiveTag(null);
      setGraphTag(null);
      setGraphFocus(null);
      setOpenNotes([]);
      setActiveNoteId(null);
      setActiveBoardId(null);
      setView("note");
    }, 0);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [vaultId, loadTree, loadTags, loadTemplates, loadBoards, loadCalendar]);

  useEffect(() => {
    if (view !== "graph" || !vaultId) return;
    let cancelled = false;
    const t = setTimeout(() => {
      if (!cancelled) loadGraph(vaultId, graphTag, graphFocus);
    }, 0);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [view, vaultId, graphTag, graphFocus, loadGraph]);

  useEffect(() => {
    if (rightTab !== "health" || !vaultId) return;
    let cancelled = false;
    const t = setTimeout(() => {
      if (!cancelled) loadHealth(vaultId);
    }, 0);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [rightTab, vaultId, loadHealth]);

  const refreshLinks = useCallback(
    async (noteId: string) => {
      setLinksLoading(true);
      try {
        const data = await api.get<LinkInfo>(`/api/notes/${noteId}/links`);
        setLinks(data);
      } catch {
        setLinks(null);
      } finally {
        setLinksLoading(false);
      }
    },
    [],
  );

  useEffect(() => {
    let cancelled = false;
    const t = setTimeout(() => {
      if (cancelled) return;
      if (activeNoteId && view === "note") {
        refreshLinks(activeNoteId);
      } else {
        setLinks(null);
      }
    }, 0);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [activeNoteId, view, refreshLinks]);

  /* ---------- note ops ---------- */
  const openNoteById = useCallback(
    async (noteId: string) => {
      setView("note");
      const existing = openNotes.find((n) => n.id === noteId);
      if (existing) {
        setActiveNoteId(noteId);
        return;
      }
      try {
        const data = await api.get<{ note: Note }>(`/api/notes/${noteId}`);
        setOpenNotes((prev) => [...prev, data.note]);
        setActiveNoteId(noteId);
      } catch (err) {
        toastError(setToasts, err, "Could not open that note.");
      }
    },
    [openNotes],
  );

  const closeTab = useCallback(
    (noteId: string) => {
      setOpenNotes((prev) => {
        const idx = prev.findIndex((n) => n.id === noteId);
        const next = prev.filter((n) => n.id !== noteId);
        if (activeNoteId === noteId) {
          const fallback = next[Math.min(idx, next.length - 1)];
          setActiveNoteId(fallback ? fallback.id : null);
        }
        return next;
      });
    },
    [activeNoteId],
  );

  const saveNote = useCallback(
    async (noteId: string, patch: { title?: string; body?: string }) => {
      const data = await api.patch<{ note: Note }>(`/api/notes/${noteId}`, patch);
      setOpenNotes((prev) => prev.map((n) => (n.id === noteId ? data.note : n)));
      if (vaultId) {
        loadTree(vaultId);
        loadTags(vaultId);
      }
    },
    [vaultId, loadTree, loadTags],
  );

  const openHistory = useCallback(async (noteId: string) => {
    setHistoryNoteId(noteId);
    setRevisionsLoading(true);
    try {
      const data = await api.get<{ revisions: NoteRevision[] }>(`/api/notes/${noteId}/revisions`);
      setRevisions(data.revisions);
    } catch {
      setRevisions([]);
    } finally {
      setRevisionsLoading(false);
    }
  }, []);

  const restoreRevision = useCallback(
    async (revisionId: string) => {
      if (!historyNoteId) return;
      const data = await api.post<{ note: Note }>(`/api/notes/${historyNoteId}/revisions/${revisionId}/restore`);
      setOpenNotes((prev) => prev.map((n) => (n.id === data.note.id ? data.note : n)));
      if (vaultId) {
        loadTree(vaultId);
        loadTags(vaultId);
      }
      toast("Restored previous version");
      await openHistory(historyNoteId);
    },
    [historyNoteId, vaultId, loadTree, loadTags, toast, openHistory],
  );

  const createNote = useCallback(
    async (title: string, folderId: string | null, body?: string) => {
      if (!vaultId) return null;
      const data = await api.post<{ note: Note }>("/api/notes", { vaultId, folderId, title, body: body ?? "" });
      await loadTree(vaultId);
      setOpenNotes((prev) => [...prev, data.note]);
      setActiveNoteId(data.note.id);
      setView("note");
      return data.note;
    },
    [vaultId, loadTree],
  );

  const createUnresolved = useCallback(
    async (title: string) => {
      try {
        const note = await createNote(title, null, `# ${title}\n\n`);
        if (note) toast(`Created “${title}”`);
      } catch (err) {
        toastError(setToasts, err, "Could not create that note.");
      }
    },
    [createNote, toast],
  );

  const openDaily = useCallback(
    async (date?: string) => {
      if (!vaultId) return;
      try {
        const data = await api.post<{ note: Note }>("/api/daily", { vaultId, ...(date ? { date } : {}) });
        await loadTree(vaultId);
        loadCalendar(vaultId, calendarMonth ?? undefined);
        setOpenNotes((prev) => (prev.some((n) => n.id === data.note.id) ? prev : [...prev, data.note]));
        setActiveNoteId(data.note.id);
        setView("note");
        setDailyOpen(false);
      } catch (err) {
        toastError(setToasts, err, "Could not open the daily note.");
      }
    },
    [vaultId, loadTree, loadCalendar, calendarMonth],
  );

  /* ---------- keyboard shortcuts ---------- */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      if (mod && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen(true);
      } else if (mod && e.key.toLowerCase() === "n" && !e.shiftKey) {
        e.preventDefault();
        setNewNoteOpen(true);
      } else if (mod && e.shiftKey && e.key.toLowerCase() === "g") {
        e.preventDefault();
        setView("graph");
      } else if (mod && e.shiftKey && e.key.toLowerCase() === "n") {
        e.preventDefault();
        setCaptureOpen(true);
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  /* ---------- derived tree ---------- */
  const visibleSummaries = useMemo(() => {
    if (!activeTag) return summaries;
    return summaries.filter((s) => s.tags.includes(activeTag));
  }, [summaries, activeTag]);

  const treeRows = useMemo(() => {
    type Row = { kind: "folder" | "note"; id: string; name: string; depth: number; folderId: string | null };
    const rows: Row[] = [];
    const byParent = new Map<string | null, Folder[]>();
    for (const f of folders) {
      const arr = byParent.get(f.parentId) ?? [];
      arr.push(f);
      byParent.set(f.parentId, arr);
    }
    const notesByFolder = new Map<string | null, NoteSummary[]>();
    for (const n of visibleSummaries) {
      const arr = notesByFolder.get(n.folderId) ?? [];
      arr.push(n);
      notesByFolder.set(n.folderId, arr);
    }
    const walk = (parent: string | null, depth: number) => {
      for (const f of byParent.get(parent) ?? []) {
        rows.push({ kind: "folder", id: f.id, name: f.name, depth, folderId: f.parentId });
        if (!collapsed.has(f.id)) {
          walk(f.id, depth + 1);
          for (const n of notesByFolder.get(f.id) ?? []) {
            rows.push({ kind: "note", id: n.id, name: n.title, depth: depth + 1, folderId: f.id });
          }
        }
      }
      if (parent === null) {
        for (const n of notesByFolder.get(null) ?? []) {
          rows.push({ kind: "note", id: n.id, name: n.title, depth: 0, folderId: null });
        }
      }
    };
    walk(null, 0);
    return rows;
  }, [folders, visibleSummaries, collapsed]);

  /* ---------- render ---------- */
  if (booting) {
    return (
      <div className="flex h-full items-center justify-center bg-bg-app" role="status" aria-label="Loading Mindvault">
        <div className="flex flex-col items-center gap-3">
          <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-accent-soft text-accent">
            <IconVault size={26} />
          </span>
          <p className="text-sm text-text-muted">Opening your vault…</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <AuthScreen onAuthed={(u) => setUser(u)} />;
  }

  const currentVault = vaults.find((v) => v.id === vaultId);

  async function handleLogout() {
    try {
      await api.post("/api/auth/logout");
    } catch {
      /* cookie cleared server-side regardless */
    }
    setUser(null);
    setVaults([]);
    setVaultId(null);
    setTree(null);
    setOpenNotes([]);
    setActiveNoteId(null);
  }

  return (
    <div className="flex h-full bg-bg-app text-text-primary">
      {/* ribbon */}
      <nav aria-label="Primary" className="flex w-[var(--rail-w)] shrink-0 flex-col items-center gap-1 border-r border-border-subtle bg-bg-rail py-2">
        <div className="relative mb-1">
          <button
            type="button"
            aria-label={`Vault: ${currentVault?.name ?? "none"}. Switch vault`}
            aria-haspopup="menu"
            aria-expanded={vaultMenuOpen}
            onClick={() => setVaultMenuOpen((v) => !v)}
            className="flex h-9 w-9 items-center justify-center rounded-lg bg-accent-soft text-accent transition-colors hover:bg-accent hover:text-white"
          >
            <IconVault size={20} />
          </button>
          <Menu open={vaultMenuOpen} onClose={() => setVaultMenuOpen(false)} className="top-0 left-11">
            <p className="px-3 pt-2 pb-1 text-[11px] font-semibold tracking-wider text-text-muted uppercase">Vaults</p>
            {vaults.map((v) => (
              <MenuItem
                key={v.id}
                onClick={() => {
                  setVaultId(v.id);
                  setVaultMenuOpen(false);
                }}
              >
                <span className="flex-1">{v.name}</span>
                {v.id === vaultId ? <span className="text-accent">●</span> : null}
              </MenuItem>
            ))}
            <div className="my-1 border-t border-border-subtle" />
            <MenuItem
              onClick={() => {
                setVaultMenuOpen(false);
                setNewVaultOpen(true);
              }}
            >
              <IconPlus size={14} /> New vault
            </MenuItem>
            {currentVault ? (
              <MenuItem
                danger
                onClick={() => {
                  setVaultMenuOpen(false);
                  setConfirmDelete({ kind: "vault", id: currentVault.id, label: currentVault.name });
                }}
              >
                <IconTrash size={14} /> Delete this vault
              </MenuItem>
            ) : null}
          </Menu>
        </div>

        <RibbonButton label="Files (explorer)" active={leftOpen && view === "note"} onClick={() => { setLeftOpen((v) => !v); setView("note"); }}>
          <IconFiles size={20} />
        </RibbonButton>
        <RibbonButton label="Search (Ctrl+K)" active={searchOpen} onClick={() => setSearchOpen(true)}>
          <IconSearch size={20} />
        </RibbonButton>
        <RibbonButton label="Graph view (Ctrl+Shift+G)" active={view === "graph"} onClick={() => setView("graph")}>
          <IconGraph size={20} />
        </RibbonButton>
        <RibbonButton label="Daily notes" active={dailyOpen} onClick={() => { if (vaultId) loadCalendar(vaultId, calendarMonth ?? undefined); setDailyOpen(true); }}>
          <IconCalendar size={20} />
        </RibbonButton>
        <RibbonButton label="Canvas boards" active={view === "canvas"} onClick={() => setCanvasPickerOpen(true)}>
          <IconCanvas size={20} />
        </RibbonButton>
        <RibbonButton label="Templates" active={templatesOpen} onClick={() => setTemplatesOpen(true)}>
          <IconTemplate size={20} />
        </RibbonButton>
        <RibbonButton label="Quick capture (Ctrl+Shift+N)" active={captureOpen} onClick={() => setCaptureOpen(true)}>
          <IconZap size={20} />
        </RibbonButton>
        <RibbonButton label="Link health" active={rightTab === "health" && rightOpen} onClick={() => { setRightTab("health"); setRightOpen(true); }}>
          <IconHealth size={20} />
        </RibbonButton>

        <div className="mt-auto flex flex-col items-center gap-1">
          <RibbonButton label="Shortcuts & help" active={helpOpen} onClick={() => setHelpOpen(true)}>
            <IconHelp size={20} />
          </RibbonButton>
          <RibbonButton label="Settings" active={settingsOpen} onClick={() => setSettingsOpen(true)}>
            <IconSettings size={20} />
          </RibbonButton>
          <div className="relative">
            <button
              type="button"
              aria-label={`Account: ${user.displayName}`}
              aria-haspopup="menu"
              aria-expanded={userMenuOpen}
              onClick={() => setUserMenuOpen((v) => !v)}
              className="mt-1 rounded-full transition-transform hover:scale-105"
            >
              <Avatar name={user.displayName} size={32} />
            </button>
            <Menu open={userMenuOpen} onClose={() => setUserMenuOpen(false)} className="bottom-0 left-11">
              <div className="px-3 pt-2 pb-1">
                <p className="text-sm font-medium text-text-primary">{user.displayName}</p>
                <p className="text-[12px] text-text-muted">{user.email}</p>
              </div>
              <div className="my-1 border-t border-border-subtle" />
              <MenuItem onClick={() => { setUserMenuOpen(false); setSettingsOpen(true); }}>
                <IconSettings size={14} /> Settings
              </MenuItem>
              <MenuItem danger onClick={() => { setUserMenuOpen(false); handleLogout(); }}>
                <IconLogout size={14} /> Sign out
              </MenuItem>
            </Menu>
          </div>
        </div>
      </nav>

      {/* left sidebar */}
      {leftOpen ? (
        <aside aria-label="File explorer" className="flex w-[var(--sidebar-w)] shrink-0 flex-col border-r border-border-subtle bg-bg-panel max-md:absolute max-md:z-30 max-md:h-full max-md:shadow-2xl">
          <div className="flex items-center gap-1 px-3 pt-3 pb-2">
            <h2 className="flex-1 text-[11px] font-semibold tracking-wider text-text-muted uppercase">Files</h2>
            <IconButton label="New note (Ctrl+N)" onClick={() => setNewNoteOpen(true)}>
              <IconFilePlus size={16} />
            </IconButton>
            <IconButton label="New folder" onClick={() => setNewFolderOpen(true)}>
              <IconFolderPlus size={16} />
            </IconButton>
            <IconButton label="Collapse explorer" onClick={() => setLeftOpen(false)}>
              <IconPanelLeft size={16} />
            </IconButton>
          </div>
          {activeTag ? (
            <div className="mx-3 mb-2 flex items-center gap-2 rounded-md bg-accent-soft px-2.5 py-1.5 text-[13px] text-accent">
              <IconTag size={14} />
              <span className="flex-1">#{activeTag}</span>
              <button type="button" aria-label="Clear tag filter" onClick={() => setActiveTag(null)} className="hover:text-text-primary">
                <IconX size={14} />
              </button>
            </div>
          ) : null}
          <div className="mv-scroll min-h-0 flex-1 overflow-y-auto px-2 pb-3" role="tree" aria-label="Vault files">
            {treeLoading ? (
              <div className="flex flex-col gap-2 px-1 pt-1" aria-hidden="true">
                <Skeleton className="h-6 w-3/4" />
                <Skeleton className="h-6 w-1/2" />
                <Skeleton className="h-6 w-2/3" />
                <Skeleton className="h-6 w-1/2" />
              </div>
            ) : treeRows.length === 0 ? (
              <EmptyState
                icon={<IconFiles size={32} />}
                title={activeTag ? "No notes with this tag" : "This vault is empty"}
                body={activeTag ? "Try a different tag from the Tags panel." : "Create your first note to start linking ideas."}
                action={
                  !activeTag ? (
                    <Button size="sm" variant="primary" onClick={() => setNewNoteOpen(true)}>
                      <IconPlus size={14} /> New note
                    </Button>
                  ) : undefined
                }
              />
            ) : (
              <ul>
                {treeRows.map((row) =>
                  row.kind === "folder" ? (
                    <FolderRow
                      key={row.id}
                      name={row.name}
                      depth={row.depth}
                      collapsed={collapsed.has(row.id)}
                      onToggle={() =>
                        setCollapsed((prev) => {
                          const next = new Set(prev);
                          if (next.has(row.id)) next.delete(row.id);
                          else next.add(row.id);
                          return next;
                        })
                      }
                      onNewNote={() => {
                        setNewNoteOpen(true);
                      }}
                      onDelete={() => setConfirmDelete({ kind: "folder", id: row.id, label: row.name })}
                    />
                  ) : (
                    <NoteRow
                      key={row.id}
                      name={row.name}
                      depth={row.depth}
                      active={row.id === activeNoteId && view === "note"}
                      onOpen={() => openNoteById(row.id)}
                      onDelete={() => setConfirmDelete({ kind: "note", id: row.id, label: row.name })}
                    />
                  ),
                )}
              </ul>
            )}
          </div>
          <div className="border-t border-border-subtle px-3 py-2 text-[11px] text-text-muted">
            {summaries.length} notes · {folders.length} folders
          </div>
        </aside>
      ) : null}

      {/* center */}
      <main className="flex min-w-0 flex-1 flex-col bg-bg-editor">
        {view === "note" ? (
          <>
            <div className="flex items-stretch gap-0 overflow-x-auto border-b border-border-subtle bg-bg-panel" style={{ height: "var(--tabbar-h)" }} role="tablist" aria-label="Open notes">
              {!leftOpen ? (
                <IconButton label="Show explorer" onClick={() => setLeftOpen(true)} className="my-auto ml-1 shrink-0">
                  <IconPanelLeft size={16} />
                </IconButton>
              ) : null}
              {openNotes.length === 0 ? (
                <p className="flex items-center px-3 text-[13px] text-text-muted">No note open — pick one from the explorer, or press Ctrl+N.</p>
              ) : (
                openNotes.map((n) => (
                  <div
                    key={n.id}
                    role="tab"
                    aria-selected={n.id === activeNoteId}
                    className={`group flex shrink-0 items-center gap-1.5 border-r border-border-subtle px-3 text-[13px] ${
                      n.id === activeNoteId ? "bg-bg-editor font-medium text-text-primary" : "text-text-secondary hover:bg-bg-hover"
                    }`}
                  >
                    <button type="button" onClick={() => setActiveNoteId(n.id)} className="max-w-[180px] truncate py-2">
                      {n.title}
                    </button>
                    <button
                      type="button"
                      aria-label={`Close ${n.title}`}
                      onClick={() => closeTab(n.id)}
                      className="rounded p-0.5 text-text-muted opacity-0 transition-opacity group-hover:opacity-100 hover:bg-bg-hover hover:text-text-primary"
                    >
                      <IconX size={13} />
                    </button>
                  </div>
                ))
              )}
              <div className="ml-auto flex shrink-0 items-center gap-1 pr-2">
                <IconButton label="New note" onClick={() => setNewNoteOpen(true)}>
                  <IconPlus size={16} />
                </IconButton>
                <IconButton label={rightOpen ? "Hide right panel" : "Show right panel"} active={rightOpen} onClick={() => setRightOpen((v) => !v)}>
                  <IconPanelRight size={16} />
                </IconButton>
              </div>
            </div>

            <div className="min-h-0 flex-1">
              {activeNote ? (
                <Editor
                  key={activeNote.id}
                  note={activeNote}
                  summaries={summaries}
                  fontSize={user.editorFontSize}
                  defaultPreview={user.defaultPreview}
                  onSave={saveNote}
                  onOpenHistory={openHistory}
                  onOpenNote={openNoteById}
                  onOpenTag={(tag) => {
                    setActiveTag(tag);
                    setRightTab("tags");
                    setRightOpen(true);
                  }}
                  onCreateUnresolved={createUnresolved}
                />
              ) : (
                <div className="flex h-full items-center justify-center">
                  <EmptyState
                    icon={<IconEdit size={36} />}
                    title="Nothing open"
                    body="Open a note from the explorer, create a daily note, or start a fresh page."
                    action={
                      <div className="flex gap-2">
                        <Button size="sm" variant="primary" onClick={() => setNewNoteOpen(true)}>
                          <IconPlus size={14} /> New note
                        </Button>
                        <Button size="sm" onClick={() => openDaily()}>
                          <IconCalendar size={14} /> Today&apos;s note
                        </Button>
                      </div>
                    }
                  />
                </div>
              )}
            </div>
          </>
        ) : view === "graph" ? (
          <GraphView
            data={graph}
            tags={tags}
            tagFilter={graphTag}
            onTagFilter={setGraphTag}
            focusId={graphFocus}
            onFocus={setGraphFocus}
            onOpenNote={openNoteById}
            loading={graphLoading}
          />
        ) : activeBoard ? (
          <CanvasView
            board={activeBoard}
            summaries={summaries}
            onSave={async (boardId, patch) => {
              const data = await api.patch<{ canvas: CanvasBoard }>(`/api/canvas/${boardId}`, patch);
              setBoards((prev) => prev.map((b) => (b.id === boardId ? data.canvas : b)));
            }}
            onOpenNote={openNoteById}
            onDeleteBoard={(id) => {
              const b = boards.find((x) => x.id === id);
              if (b) setConfirmDelete({ kind: "board", id, label: b.name });
            }}
          />
        ) : (
          <div className="flex h-full items-center justify-center">
            <EmptyState
              icon={<IconCanvas size={36} />}
              title="No canvas open"
              body="Pick a board or create a new one to sketch ideas spatially."
              action={
                <Button size="sm" variant="primary" onClick={() => setCanvasPickerOpen(true)}>
                  <IconPlus size={14} /> Open canvas boards
                </Button>
              }
            />
          </div>
        )}
      </main>

      {/* right panel */}
      {rightOpen && view === "note" ? (
        <aside aria-label="Note panels" className="flex w-[var(--rightpanel-w)] shrink-0 flex-col border-l border-border-subtle bg-bg-panel max-lg:hidden">
          <div className="flex items-center gap-0.5 border-b border-border-subtle px-2 pt-2" role="tablist" aria-label="Panels">
            <RightTabButton label="Links" icon={<IconLink size={15} />} active={rightTab === "links"} onClick={() => setRightTab("links")} />
            <RightTabButton label="Tags" icon={<IconTag size={15} />} active={rightTab === "tags"} onClick={() => setRightTab("tags")} />
            <RightTabButton label="Outline" icon={<IconOutline size={15} />} active={rightTab === "outline"} onClick={() => setRightTab("outline")} />
            <RightTabButton label="Health" icon={<IconHealth size={15} />} active={rightTab === "health"} onClick={() => setRightTab("health")} />
            <IconButton label="Hide panel" onClick={() => setRightOpen(false)} className="ml-auto">
              <IconX size={15} />
            </IconButton>
          </div>
          <div className="mv-scroll min-h-0 flex-1 overflow-y-auto">
            {rightTab === "links" ? (
              <BacklinksPanel links={links} loading={linksLoading} onOpenNote={openNoteById} onCreateUnresolved={createUnresolved} />
            ) : rightTab === "tags" ? (
              <TagsPanel tags={tags} activeTag={activeTag} onSelectTag={setActiveTag} />
            ) : rightTab === "outline" ? (
              <OutlinePanel note={activeNote} />
            ) : (
              <HealthPanelView health={health} loading={healthLoading} onOpenNote={openNoteById} />
            )}
          </div>
        </aside>
      ) : null}

      {/* modals */}
      <SearchModal open={searchOpen} onClose={() => setSearchOpen(false)} summaries={summaries} onOpenNote={openNoteById} />
      <DailyModal
        open={dailyOpen}
        onClose={() => setDailyOpen(false)}
        calendar={calendar}
        onOpenDate={(d) => openDaily(d)}
        onPrevMonth={() => {
          if (!vaultId || !calendarMonth) return;
          const [y, m] = calendarMonth.split("-").map(Number);
          const prev = new Date(y, m - 2, 1);
          const key = `${prev.getFullYear()}-${String(prev.getMonth() + 1).padStart(2, "0")}`;
          loadCalendar(vaultId, key);
        }}
        onNextMonth={() => {
          if (!vaultId || !calendarMonth) return;
          const [y, m] = calendarMonth.split("-").map(Number);
          const next = new Date(y, m, 1);
          const key = `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, "0")}`;
          loadCalendar(vaultId, key);
        }}
      />
      <TemplatesModal
        open={templatesOpen}
        onClose={() => setTemplatesOpen(false)}
        templates={templates}
        activeNoteTitle={activeNote?.title ?? null}
        onUse={async (templateId, mode) => {
          if (!vaultId) return;
          try {
            if (mode === "append" && activeNote) {
              const data = await api.post<{ noteId: string }>(`/api/templates/${templateId}/use`, { vaultId, appendToNoteId: activeNote.id });
              const fresh = await api.get<{ note: Note }>(`/api/notes/${data.noteId}`);
              setOpenNotes((prev) => prev.map((n) => (n.id === fresh.note.id ? fresh.note : n)));
              toast("Template appended");
            } else {
              const title = window.prompt("Title for the new note from template:")?.trim();
              if (!title) return;
              const data = await api.post<{ noteId: string }>(`/api/templates/${templateId}/use`, { vaultId, title });
              await loadTree(vaultId);
              await openNoteById(data.noteId);
              toast(`Created “${title}” from template`);
            }
            setTemplatesOpen(false);
          } catch (err) {
            toastError(setToasts, err, "Could not apply the template.");
          }
        }}
        onCreate={async (name, body, category) => {
          if (!vaultId) return;
          try {
            const data = await api.post<{ template: Template }>("/api/templates", { vaultId, name, body, category });
            setTemplates((prev) => [...prev, data.template]);
            toast("Template created");
          } catch (err) {
            toastError(setToasts, err, "Could not create the template.");
          }
        }}
        onDelete={async (id) => {
          try {
            await api.del(`/api/templates/${id}`);
            setTemplates((prev) => prev.filter((t) => t.id !== id));
            toast("Template deleted");
          } catch (err) {
            toastError(setToasts, err, "Could not delete the template.");
          }
        }}
      />
      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        user={user}
        onSave={async (patch) => {
          const data = await api.patch<{ user: User }>("/api/settings", patch);
          setUser(data.user);
          toast("Settings saved");
        }}
        onChangePassword={async (current, next) => {
          await api.post("/api/auth/change-password", { currentPassword: current, newPassword: next });
          toast("Password updated");
        }}
      />
      <CaptureModal
        open={captureOpen}
        onClose={() => setCaptureOpen(false)}
        onCapture={async (text) => {
          if (!vaultId) return;
          const data = await api.put<{ note: Note }>("/api/daily", { vaultId, text });
          await loadTree(vaultId);
          setOpenNotes((prev) => (prev.some((n) => n.id === data.note.id) ? prev.map((n) => (n.id === data.note.id ? data.note : n)) : [...prev, data.note]));
          setActiveNoteId(data.note.id);
          setView("note");
          toast("Captured to Inbox");
        }}
      />
      <HelpModal open={helpOpen} onClose={() => setHelpOpen(false)} />
      <HistoryModal
        open={historyNoteId !== null}
        onClose={() => setHistoryNoteId(null)}
        noteTitle={openNotes.find((n) => n.id === historyNoteId)?.title ?? ""}
        revisions={revisions}
        loading={revisionsLoading}
        onRestore={restoreRevision}
      />
      <VaultPicker
        open={canvasPickerOpen}
        onClose={() => setCanvasPickerOpen(false)}
        boards={boards}
        onOpenBoard={(id) => {
          setActiveBoardId(id);
          setView("canvas");
        }}
        onCreateBoard={async (name) => {
          if (!vaultId) return;
          try {
            const data = await api.post<{ canvas: CanvasBoard }>("/api/canvas", { vaultId, name });
            setBoards((prev) => [data.canvas, ...prev]);
            setActiveBoardId(data.canvas.id);
            setView("canvas");
            setCanvasPickerOpen(false);
            toast("Canvas created");
          } catch (err) {
            toastError(setToasts, err, "Could not create the canvas.");
          }
        }}
      />

      <NewNoteModal
        open={newNoteOpen}
        onClose={() => setNewNoteOpen(false)}
        folders={folders}
        onSubmit={async (name, folderId) => {
          try {
            await createNote(name, folderId);
            setNewNoteOpen(false);
            toast(`Created “${name}”`);
          } catch (err) {
            toastError(setToasts, err, "Could not create the note.");
          }
        }}
      />
      <NamePromptModal
        open={newFolderOpen}
        onClose={() => setNewFolderOpen(false)}
        title="New folder"
        label="Folder name"
        placeholder="Archive"
        submitLabel="Create folder"
        onSubmit={async (name) => {
          if (!vaultId) return;
          try {
            await api.post("/api/folders", { vaultId, name });
            await loadTree(vaultId);
            setNewFolderOpen(false);
            toast(`Created folder “${name}”`);
          } catch (err) {
            toastError(setToasts, err, "Could not create the folder.");
          }
        }}
      />
      <NamePromptModal
        open={newVaultOpen}
        onClose={() => setNewVaultOpen(false)}
        title="New vault"
        label="Vault name"
        placeholder="Research vault"
        submitLabel="Create vault"
        onSubmit={async (name) => {
          try {
            const data = await api.post<{ vault: Vault }>("/api/vaults", { name });
            await loadVaults();
            setVaultId(data.vault.id);
            setNewVaultOpen(false);
            toast(`Created vault “${name}”`);
          } catch (err) {
            toastError(setToasts, err, "Could not create the vault.");
          }
        }}
      />

      <Modal open={confirmDelete !== null} onClose={() => setConfirmDelete(null)} title="Are you sure?">
        {confirmDelete ? (
          <div className="flex flex-col gap-4">
            <p className="text-sm text-text-secondary">
              {confirmDelete.kind === "folder"
                ? `Delete “${confirmDelete.label}” and everything inside it? This cannot be undone.`
                : confirmDelete.kind === "vault"
                  ? `Delete the vault “${confirmDelete.label}” with all its notes? This cannot be undone.`
                  : `Delete “${confirmDelete.label}”? This cannot be undone.`}
            </p>
            <div className="flex gap-2">
              <Button
                variant="danger"
                onClick={async () => {
                  const target = confirmDelete;
                  setConfirmDelete(null);
                  try {
                    if (target.kind === "note") {
                      await api.del(`/api/notes/${target.id}`);
                      closeTab(target.id);
                      if (vaultId) loadTree(vaultId);
                    } else if (target.kind === "folder") {
                      await api.del(`/api/folders/${target.id}`);
                      if (vaultId) loadTree(vaultId);
                    } else if (target.kind === "board") {
                      await api.del(`/api/canvas/${target.id}`);
                      setBoards((prev) => prev.filter((b) => b.id !== target.id));
                      if (activeBoardId === target.id) {
                        setActiveBoardId(null);
                        setView("note");
                      }
                    } else {
                      await api.del(`/api/vaults/${target.id}`);
                      const list = await loadVaults();
                      if (list[0]) setVaultId(list[0].id);
                    }
                    toast("Deleted");
                  } catch (err) {
                    toastError(setToasts, err, "Could not delete that.");
                  }
                }}
              >
                Delete
              </Button>
              <Button variant="ghost" onClick={() => setConfirmDelete(null)}>
                Cancel
              </Button>
            </div>
          </div>
        ) : null}
      </Modal>

      <Toasts toasts={toasts} dismiss={(id) => setToasts((t) => t.filter((x) => x.id !== id))} />
    </div>
  );
}

function RibbonButton({
  label,
  active,
  onClick,
  children,
}: {
  label: string;
  active?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={active}
      onClick={onClick}
      className={`relative flex h-9 w-9 items-center justify-center rounded-lg transition-colors duration-150 ${
        active ? "bg-accent-soft text-accent" : "text-text-secondary hover:bg-bg-hover hover:text-text-primary"
      }`}
    >
      {active ? <span className="absolute left-[-6px] h-5 w-[3px] rounded-full bg-accent" aria-hidden="true" /> : null}
      {children}
    </button>
  );
}

function RightTabButton({
  label,
  icon,
  active,
  onClick,
}: {
  label: string;
  icon: React.ReactNode;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      onClick={onClick}
      className={`inline-flex items-center gap-1.5 rounded-t-md px-2.5 py-1.5 text-[12px] font-medium transition-colors ${
        active ? "bg-bg-editor text-text-primary" : "text-text-muted hover:bg-bg-hover hover:text-text-secondary"
      }`}
    >
      {icon}
      {label}
    </button>
  );
}

function FolderRow({
  name,
  depth,
  collapsed,
  onToggle,
  onNewNote,
  onDelete,
}: {
  name: string;
  depth: number;
  collapsed: boolean;
  onToggle: () => void;
  onNewNote: () => void;
  onDelete: () => void;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  return (
    <li className="relative" role="treeitem" aria-expanded={!collapsed} aria-selected={false}>
      <div
        className="group flex items-center gap-1 rounded-md pr-1 text-text-secondary transition-colors hover:bg-bg-hover hover:text-text-primary"
        style={{ paddingLeft: `${depth * 14 + 4}px` }}
      >
        <button type="button" onClick={onToggle} aria-label={`${collapsed ? "Expand" : "Collapse"} folder ${name}`} className="shrink-0 p-0.5">
          {collapsed ? <IconChevronRight size={14} /> : <IconChevronDown size={14} />}
        </button>
        <IconFolder size={15} className="shrink-0 text-text-muted" />
        <button type="button" onClick={onToggle} className="min-w-0 flex-1 truncate py-[5px] text-left text-[13px]">
          {name}
        </button>
        <span className="relative shrink-0">
          <button
            type="button"
            aria-label={`Folder actions for ${name}`}
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((v) => !v)}
            className="rounded p-0.5 opacity-0 transition-opacity group-hover:opacity-100 hover:bg-bg-hover"
          >
            <IconDots size={14} />
          </button>
          <Menu open={menuOpen} onClose={() => setMenuOpen(false)} className="top-6 right-0">
            <MenuItem onClick={() => { setMenuOpen(false); onNewNote(); }}>
              <IconFilePlus size={14} /> New note here
            </MenuItem>
            <MenuItem danger onClick={() => { setMenuOpen(false); onDelete(); }}>
              <IconTrash size={14} /> Delete folder
            </MenuItem>
          </Menu>
        </span>
      </div>
    </li>
  );
}

function NoteRow({
  name,
  depth,
  active,
  onOpen,
  onDelete,
}: {
  name: string;
  depth: number;
  active: boolean;
  onOpen: () => void;
  onDelete: () => void;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  return (
    <li className="relative" role="treeitem" aria-selected={active}>
      <div
        className={`group flex items-center gap-1.5 rounded-md pr-1 transition-colors ${
          active ? "bg-accent-soft text-accent" : "text-text-secondary hover:bg-bg-hover hover:text-text-primary"
        }`}
        style={{ paddingLeft: `${depth * 14 + 22}px` }}
      >
        <button type="button" onClick={onOpen} className="min-w-0 flex-1 truncate py-[5px] text-left text-[13px]">
          {name}
        </button>
        <span className="relative shrink-0">
          <button
            type="button"
            aria-label={`Note actions for ${name}`}
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((v) => !v)}
            className="rounded p-0.5 opacity-0 transition-opacity group-hover:opacity-100 hover:bg-bg-hover"
          >
            <IconDots size={14} />
          </button>
          <Menu open={menuOpen} onClose={() => setMenuOpen(false)} className="top-6 right-0">
            <MenuItem onClick={() => { setMenuOpen(false); onOpen(); }}>
              <IconEdit size={14} /> Open
            </MenuItem>
            <MenuItem danger onClick={() => { setMenuOpen(false); onDelete(); }}>
              <IconTrash size={14} /> Delete note
            </MenuItem>
          </Menu>
        </span>
      </div>
    </li>
  );
}

function NamePromptModal({
  open,
  onClose,
  title,
  label,
  placeholder,
  submitLabel,
  onSubmit,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  label: string;
  placeholder: string;
  submitLabel: string;
  onSubmit: (name: string) => Promise<void>;
}) {
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open) {
      const t = setTimeout(() => setValue(""), 0);
      return () => clearTimeout(t);
    }
  }, [open]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!value.trim()) return;
    setBusy(true);
    try {
      await onSubmit(value.trim());
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal open={open} onClose={onClose} title={title}>
      <form onSubmit={submit} className="flex flex-col gap-3">
        <Field label={label} htmlFor={`prompt-${title}`}>
          <TextInput
            id={`prompt-${title}`}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder={placeholder}
            autoFocus
            required
          />
        </Field>
        <div className="flex gap-2">
          <Button type="submit" variant="primary" loading={busy} disabled={!value.trim()}>
            {submitLabel}
          </Button>
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancel
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function NewNoteModal({
  open,
  onClose,
  folders,
  onSubmit,
}: {
  open: boolean;
  onClose: () => void;
  folders: Folder[];
  onSubmit: (name: string, folderId: string | null) => Promise<void>;
}) {
  const [value, setValue] = useState("");
  const [folderId, setFolderId] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open) {
      const t = setTimeout(() => {
        setValue("");
        setFolderId("");
      }, 0);
      return () => clearTimeout(t);
    }
  }, [open]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!value.trim()) return;
    setBusy(true);
    try {
      await onSubmit(value.trim(), folderId || null);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="New note">
      <form onSubmit={submit} className="flex flex-col gap-3">
        <Field label="Note title" htmlFor="prompt-new-note">
          <TextInput
            id="prompt-new-note"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder="Untitled idea"
            autoFocus
            required
          />
        </Field>
        <FolderSelect id="new-note-folder" label="Folder" value={folderId} onChange={setFolderId} folders={folders} />
        <div className="flex gap-2">
          <Button type="submit" variant="primary" loading={busy} disabled={!value.trim()}>
            Create note
          </Button>
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancel
          </Button>
        </div>
      </form>
    </Modal>
  );
}

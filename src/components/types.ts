export type User = {
  id: string;
  email: string;
  displayName: string;
  bio: string;
  editorFontSize: number;
  defaultPreview: boolean;
  dailyFolder: string;
  createdAt: string;
};

export type Vault = { id: string; name: string; createdAt: string; updatedAt: string };

export type Folder = {
  id: string;
  vaultId: string;
  parentId: string | null;
  name: string;
  createdAt: string;
  updatedAt: string;
};

export type Note = {
  id: string;
  vaultId: string;
  folderId: string | null;
  title: string;
  body: string;
  tags: string[];
  isDaily: boolean;
  dailyDate: string | null;
  createdAt: string;
  updatedAt: string;
};

export type NoteSummary = {
  id: string;
  vaultId: string;
  folderId: string | null;
  title: string;
  tags: string[];
  isDaily: boolean;
  dailyDate: string | null;
  excerpt: string;
  updatedAt: string;
};

export type Tree = { vaultId: string; folders: Folder[]; notes: NoteSummary[] };

export type LinkInfo = {
  noteId: string;
  title: string;
  backlinks: { id: string; title: string; excerpt: string }[];
  outgoing: { target: string; resolvedId: string | null; title: string | null; embed: boolean }[];
  unresolved: string[];
};

export type TagCount = { tag: string; count: number };

export type GraphNode = { id: string; title: string; tags: string[]; degree: number; isDaily: boolean };
export type GraphData = { nodes: GraphNode[]; edges: { source: string; target: string }[] };

export type HealthPanel = {
  totalNotes: number;
  totalLinks: number;
  orphans: { id: string; title: string }[];
  brokenLinks: { fromId: string; fromTitle: string; target: string }[];
  mostLinked: { id: string; title: string; inbound: number }[];
  stale: { id: string; title: string; updatedAt: string }[];
};

export type Template = {
  id: string;
  vaultId: string;
  name: string;
  body: string;
  category: string;
  createdAt: string;
  updatedAt: string;
};

export type CanvasNode = {
  id: string;
  kind: "note" | "text";
  noteId: string | null;
  text: string;
  x: number;
  y: number;
  w: number;
  h: number;
};
export type CanvasEdge = { id: string; fromNodeId: string; toNodeId: string; label: string };
export type CanvasBoard = {
  id: string;
  vaultId: string;
  name: string;
  nodes: CanvasNode[];
  edges: CanvasEdge[];
  updatedAt: string;
};

export type DailyCalendar = { month: string; days: string[]; streak: number; today: string };

export type RevisionSource = "edit" | "restore" | "template" | "capture";

export type NoteRevision = {
  id: string;
  noteId: string;
  title: string;
  body: string;
  tags: string[];
  source: RevisionSource;
  createdAt: string;
};

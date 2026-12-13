#!/usr/bin/env node
/* HTTP smoke matrix for Mindvault — cookie-jar fetch against the prod build. */
const BASE = process.env.BASE_URL || "http://127.0.0.1:4010";
let cookie = "";
let passed = 0;

function assert(cond, label, extra = "") {
  if (!cond) {
    console.error(`FAIL: ${label} ${extra}`);
    process.exit(1);
  }
  passed++;
  console.log(`ok: ${label}`);
}

async function req(method, path, body, useCookie = true) {
  const headers = { "Content-Type": "application/json" };
  if (useCookie && cookie) headers.Cookie = cookie;
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    redirect: "manual",
  });
  const setCookie = res.headers.get("set-cookie");
  if (setCookie) {
    const m = setCookie.match(/mindvault_session=([^;]*)/);
    if (m) cookie = `mindvault_session=${m[1]}`;
  }
  let json = null;
  try {
    json = await res.json();
  } catch {
    json = null;
  }
  return { status: res.status, json, headers: res.headers };
}

const noLeak = (json, label) => {
  const s = JSON.stringify(json ?? "");
  assert(!s.includes("passwordHash"), `${label}: no passwordHash leak`);
  assert(!s.includes("JWT_SECRET"), `${label}: no secret leak`);
};

async function main() {
  // health
  let r = await req("GET", "/api/health", undefined, false);
  assert(r.status === 200 && r.json?.data?.status === "ok", "health 200");

  // unauthenticated me -> 200 {user:null}
  cookie = "";
  r = await req("GET", "/api/auth/me", undefined, false);
  assert(r.status === 200 && r.json?.data?.user === null, "me unauthenticated returns null user");

  // unauthenticated vaults -> 401
  r = await req("GET", "/api/vaults", undefined, false);
  assert(r.status === 401, "vaults unauthenticated 401", `got ${r.status}`);

  // login as demo user
  r = await req("POST", "/api/auth/login", { email: "ada@mindvault.example", password: "Demo1234!" }, false);
  assert(r.status === 200 && r.json?.data?.user?.email === "ada@mindvault.example", "demo login 200");
  assert(cookie.startsWith("mindvault_session="), "login sets session cookie");
  noLeak(r.json, "login");

  // wrong password -> 401
  const savedCookie = cookie;
  cookie = "";
  r = await req("POST", "/api/auth/login", { email: "ada@mindvault.example", password: "Wrong1234" }, false);
  assert(r.status === 401, "wrong password 401");
  cookie = savedCookie;

  // tampered cookie -> me null
  const tampered = cookie.replace(/=.*/, "=tampered.value.here");
  const realCookie = cookie;
  cookie = tampered;
  r = await req("GET", "/api/auth/me");
  assert(r.status === 200 && r.json?.data?.user === null, "tampered token -> null user");
  cookie = realCookie;

  // vaults list
  r = await req("GET", "/api/vaults");
  assert(r.status === 200 && Array.isArray(r.json.data.vaults) && r.json.data.vaults.length >= 1, "vaults listed");
  const vaultId = r.json.data.vaults[0].id;

  // tree: rich seed
  r = await req("GET", `/api/vaults/${vaultId}`);
  assert(r.status === 200, "tree 200");
  const { folders, notes } = r.json.data;
  assert(folders.length >= 4, `seed folders >= 4 (got ${folders.length})`);
  assert(notes.length >= 25, `seed notes >= 25 (got ${notes.length})`);
  const welcome = notes.find((n) => n.title === "Welcome to Mindvault");
  assert(!!welcome, "welcome note seeded");

  // foreign vault -> 404 (ownership hiding)
  r = await req("GET", `/api/vaults/64b64c000000000000000099`);
  assert(r.status === 404, "foreign vault 404");

  // create note with wikilink + tag
  const stamp = Date.now();
  r = await req("POST", "/api/notes", {
    vaultId,
    title: `Smoke Note ${stamp}`,
    body: `# Smoke Note ${stamp}\n\nLinks to [[Welcome to Mindvault]] and [[Missing Smoke Target]].\n\n#smoketag\n`,
  });
  assert(r.status === 201, "create note 201", `got ${r.status} ${JSON.stringify(r.json)}`);
  const smokeId = r.json.data.note.id;
  assert(r.json.data.note.tags.includes("smoketag"), "tags extracted on create");

  // duplicate title -> 409
  r = await req("POST", "/api/notes", { vaultId, title: `Smoke Note ${stamp}`, body: "dup" });
  assert(r.status === 409, "duplicate note title 409");

  // backlinks computed server-side
  r = await req("GET", `/api/notes/${welcome.id}/links`);
  assert(r.status === 200, "links endpoint 200");
  assert(r.json.data.backlinks.some((b) => b.id === smokeId), "backlink from smoke note computed");
  assert(r.json.data.outgoing.length >= 3, "welcome outgoing links resolved");

  // smoke note links: one resolved, one unresolved
  r = await req("GET", `/api/notes/${smokeId}/links`);
  assert(r.json.data.unresolved.includes("Missing Smoke Target"), "unresolved wikilink reported");

  // tag filter via tags endpoint + search by tag content
  r = await req("GET", `/api/tags?vaultId=${vaultId}`);
  assert(r.json.data.tags.some((t) => t.tag === "smoketag" && t.count === 1), "tag pane includes smoketag");

  // search: hit, miss, regex safety
  r = await req("GET", `/api/search?q=Welcome&vaultId=${vaultId}`);
  assert(r.status === 200 && r.json.data.items.length >= 1, "search hit");
  r = await req("GET", `/api/search?q=zzz-no-such-text&vaultId=${vaultId}`);
  assert(r.status === 200 && r.json.data.items.length === 0, "search miss -> []");
  r = await req("GET", `/api/search?q=${encodeURIComponent(".*")}&vaultId=${vaultId}`);
  assert(r.status === 200 && r.json.data.items.length === 0, "search regex escaped (.* literal)");

  // daily note: create/open today (idempotent)
  r = await req("POST", "/api/daily", { vaultId });
  assert(r.status === 201 && r.json.data.note.isDaily === true, "daily note created/opened");
  const dailyId = r.json.data.note.id;
  r = await req("POST", "/api/daily", { vaultId });
  assert(r.json.data.note.id === dailyId, "daily note idempotent same-day");

  // daily calendar + streak
  r = await req("GET", `/api/daily?vaultId=${vaultId}`);
  assert(r.status === 200 && typeof r.json.data.streak === "number" && r.json.data.streak >= 1, `daily streak >= 1 (got ${r.json.data.streak})`);

  // quick capture
  r = await req("PUT", "/api/daily", { vaultId, text: `smoke capture ${stamp}` });
  assert(r.status === 201 && r.json.data.note.title === "Inbox", "quick capture appends to Inbox");

  // graph data
  r = await req("GET", `/api/graph?vaultId=${vaultId}`);
  assert(r.status === 200 && r.json.data.nodes.length >= 25, `graph nodes >= 25 (got ${r.json.data.nodes?.length})`);
  assert(r.json.data.edges.length >= 10, `graph edges >= 10 (got ${r.json.data.edges?.length})`);
  r = await req("GET", `/api/graph?vaultId=${vaultId}&tag=project/atlas`);
  assert(r.status === 200 && r.json.data.nodes.length >= 5 && r.json.data.nodes.length < 28, "graph tag filter narrows");

  // health panel
  r = await req("GET", `/api/health-panel?vaultId=${vaultId}`);
  assert(r.status === 200, "health panel 200");
  assert(r.json.data.totalNotes >= 25, "health totalNotes");
  assert(r.json.data.brokenLinks.some((b) => b.target === "Missing Smoke Target"), "health panel broken links");
  assert(r.json.data.mostLinked.length >= 1, "health panel most-linked");

  // templates: list + use
  r = await req("GET", `/api/templates?vaultId=${vaultId}`);
  assert(r.status === 200 && r.json.data.templates.length >= 5, "templates seeded >= 5");
  const tpl = r.json.data.templates[0];
  r = await req("POST", `/api/templates/${tpl.id}/use`, { vaultId, title: `From Template ${stamp}` });
  assert(r.status === 201 && !!r.json.data.noteId, "template use creates note");

  // canvas: list + create + patch node/edge
  r = await req("GET", `/api/canvas?vaultId=${vaultId}`);
  assert(r.status === 200 && r.json.data.canvases.length >= 1, "canvas seeded");
  const board = r.json.data.canvases[0];
  assert(board.nodes.length >= 5 && board.edges.length >= 5, "seeded canvas has nodes+edges");
  r = await req("POST", "/api/canvas", { vaultId, name: `Smoke Board ${stamp}` });
  assert(r.status === 201, "canvas create 201");
  const newBoardId = r.json.data.canvas.id;
  const nodeId = "64b64c000000000000000b01";
  r = await req("PATCH", `/api/canvas/${newBoardId}`, {
    nodes: [{ id: nodeId, kind: "note", noteId: smokeId, x: 10, y: 20 }],
    edges: [],
  });
  assert(r.status === 200 && r.json.data.canvas.nodes.length === 1, "canvas patch node");
  r = await req("DELETE", `/api/canvas/${newBoardId}`);
  assert(r.status === 200, "canvas delete");

  // folder CRUD + move note
  r = await req("POST", "/api/folders", { vaultId, name: `Smoke Folder ${stamp}` });
  assert(r.status === 201, "folder create 201");
  const folderId = r.json.data.folder.id;
  r = await req("PATCH", `/api/notes/${smokeId}`, { folderId });
  assert(r.status === 200 && r.json.data.note.folderId === folderId, "note moved to folder");
  r = await req("DELETE", `/api/folders/${folderId}`);
  assert(r.status === 200, "folder delete (recursive)");

  // note CRUD cleanup
  r = await req("GET", `/api/notes/${smokeId}`);
  assert(r.status === 404, "note gone after folder cascade delete");

  // validation + auth edges
  r = await req("POST", "/api/notes", { vaultId, title: "" });
  assert(r.status === 400, "empty title 400");
  r = await req("PATCH", `/api/notes/${welcome.id}`, { ownerId: "64b64c000000000000000c01" });
  assert(r.status === 400, "locked-field PATCH 400");
  r = await req("GET", `/api/notes/not-an-id`);
  assert(r.status === 400, "malformed id 400");

  // register fresh user -> own empty vault; foreign access hidden
  cookie = "";
  r = await req("POST", "/api/auth/register", {
    email: `smoke${stamp}@mindvault.example`,
    password: "Smoke1234!",
    displayName: "Smoke Tester",
  }, false);
  assert(r.status === 201, "register 201");
  r = await req("GET", `/api/vaults/${vaultId}`);
  assert(r.status === 404, "other user's vault hidden (404)");
  r = await req("POST", "/api/auth/logout", {});
  assert(r.status === 200, "logout 200");
  r = await req("GET", "/api/vaults");
  assert(r.status === 401, "after logout vaults 401");

  console.log(`\nSMOKE PASSED (${passed} assertions)`);
}

main().catch((e) => {
  console.error("SMOKE ERROR:", e);
  process.exit(1);
});

import { objectId, createCanvasSchema } from "@/lib/schemas";
import { listCanvases, createCanvas } from "@/lib/services/template-canvas-service";
import { requireSession } from "@/lib/auth";
import { ok, handleError, readJson } from "@/lib/api";

export async function GET(request: Request) {
  try {
    const session = await requireSession();
    const url = new URL(request.url);
    const vaultId = url.searchParams.get("vaultId") ?? "";
    objectId.parse(vaultId);
    const canvases = await listCanvases(session.userId, vaultId);
    return ok({ canvases });
  } catch (e) {
    return handleError(e);
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireSession();
    const body = createCanvasSchema.parse(await readJson(request));
    const canvas = await createCanvas(session.userId, body.vaultId, body.name);
    return ok({ canvas }, 201);
  } catch (e) {
    return handleError(e);
  }
}

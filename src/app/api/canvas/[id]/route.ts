import { objectId, patchCanvasSchema } from "@/lib/schemas";
import { getCanvas, patchCanvas, deleteCanvas } from "@/lib/services/template-canvas-service";
import { requireSession } from "@/lib/auth";
import { ok, handleError, readJson } from "@/lib/api";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: Request, ctx: Ctx) {
  try {
    const session = await requireSession();
    const { id } = await ctx.params;
    objectId.parse(id);
    const canvas = await getCanvas(session.userId, id);
    return ok({ canvas });
  } catch (e) {
    return handleError(e);
  }
}

export async function PATCH(request: Request, ctx: Ctx) {
  try {
    const session = await requireSession();
    const { id } = await ctx.params;
    objectId.parse(id);
    const body = patchCanvasSchema.parse(await readJson(request));
    const canvas = await patchCanvas(session.userId, id, body);
    return ok({ canvas });
  } catch (e) {
    return handleError(e);
  }
}

export async function DELETE(_req: Request, ctx: Ctx) {
  try {
    const session = await requireSession();
    const { id } = await ctx.params;
    objectId.parse(id);
    await deleteCanvas(session.userId, id);
    return ok({ deleted: true });
  } catch (e) {
    return handleError(e);
  }
}

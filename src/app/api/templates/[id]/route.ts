import { objectId, patchTemplateSchema } from "@/lib/schemas";
import { patchTemplate, deleteTemplate } from "@/lib/services/template-canvas-service";
import { requireSession } from "@/lib/auth";
import { ok, handleError, readJson } from "@/lib/api";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, ctx: Ctx) {
  try {
    const session = await requireSession();
    const { id } = await ctx.params;
    objectId.parse(id);
    const body = patchTemplateSchema.parse(await readJson(request));
    const template = await patchTemplate(session.userId, id, body);
    return ok({ template });
  } catch (e) {
    return handleError(e);
  }
}

export async function DELETE(_req: Request, ctx: Ctx) {
  try {
    const session = await requireSession();
    const { id } = await ctx.params;
    objectId.parse(id);
    await deleteTemplate(session.userId, id);
    return ok({ deleted: true });
  } catch (e) {
    return handleError(e);
  }
}

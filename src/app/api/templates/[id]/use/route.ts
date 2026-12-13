import { objectId, useTemplateSchema } from "@/lib/schemas";
import { applyTemplate } from "@/lib/services/template-canvas-service";
import { requireSession } from "@/lib/auth";
import { ok, handleError, readJson } from "@/lib/api";

type Ctx = { params: Promise<{ id: string }> };

export async function POST(request: Request, ctx: Ctx) {
  try {
    const session = await requireSession();
    const { id } = await ctx.params;
    objectId.parse(id);
    const body = useTemplateSchema.parse(await readJson(request));
    const result = await applyTemplate(session.userId, id, body);
    return ok(result, result.created ? 201 : 200);
  } catch (e) {
    return handleError(e);
  }
}

import { objectId, patchPropertiesSchema } from "@/lib/schemas";
import { patchNoteProperties } from "@/lib/services/vault-service";
import { requireSession } from "@/lib/auth";
import { ok, handleError, readJson } from "@/lib/api";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, ctx: Ctx) {
  try {
    const session = await requireSession();
    const { id } = await ctx.params;
    objectId.parse(id);
    const body = patchPropertiesSchema.parse(await readJson(request));
    const note = await patchNoteProperties(session.userId, id, body.properties);
    return ok({ note });
  } catch (e) {
    return handleError(e);
  }
}

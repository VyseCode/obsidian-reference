import { objectId, patchFolderSchema } from "@/lib/schemas";
import { patchFolder, deleteFolder } from "@/lib/services/vault-service";
import { requireSession } from "@/lib/auth";
import { ok, handleError, readJson } from "@/lib/api";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, ctx: Ctx) {
  try {
    const session = await requireSession();
    const { id } = await ctx.params;
    objectId.parse(id);
    const body = patchFolderSchema.parse(await readJson(request));
    const folder = await patchFolder(session.userId, id, body);
    return ok({ folder });
  } catch (e) {
    return handleError(e);
  }
}

export async function DELETE(_req: Request, ctx: Ctx) {
  try {
    const session = await requireSession();
    const { id } = await ctx.params;
    objectId.parse(id);
    await deleteFolder(session.userId, id);
    return ok({ deleted: true });
  } catch (e) {
    return handleError(e);
  }
}

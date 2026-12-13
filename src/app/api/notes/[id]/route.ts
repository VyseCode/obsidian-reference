import { objectId, patchNoteSchema } from "@/lib/schemas";
import { getNote, patchNote, deleteNote } from "@/lib/services/vault-service";
import { requireSession } from "@/lib/auth";
import { ok, handleError, readJson } from "@/lib/api";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: Request, ctx: Ctx) {
  try {
    const session = await requireSession();
    const { id } = await ctx.params;
    objectId.parse(id);
    const note = await getNote(session.userId, id);
    return ok({ note });
  } catch (e) {
    return handleError(e);
  }
}

export async function PATCH(request: Request, ctx: Ctx) {
  try {
    const session = await requireSession();
    const { id } = await ctx.params;
    objectId.parse(id);
    const body = patchNoteSchema.parse(await readJson(request));
    const note = await patchNote(session.userId, id, body);
    return ok({ note });
  } catch (e) {
    return handleError(e);
  }
}

export async function DELETE(_req: Request, ctx: Ctx) {
  try {
    const session = await requireSession();
    const { id } = await ctx.params;
    objectId.parse(id);
    await deleteNote(session.userId, id);
    return ok({ deleted: true });
  } catch (e) {
    return handleError(e);
  }
}

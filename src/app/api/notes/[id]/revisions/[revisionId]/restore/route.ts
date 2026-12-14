import { objectId } from "@/lib/schemas";
import { restoreRevision } from "@/lib/services/vault-service";
import { requireSession } from "@/lib/auth";
import { ok, handleError } from "@/lib/api";

type Ctx = { params: Promise<{ id: string; revisionId: string }> };

export async function POST(_req: Request, ctx: Ctx) {
  try {
    const session = await requireSession();
    const { id, revisionId } = await ctx.params;
    objectId.parse(id);
    objectId.parse(revisionId);
    const note = await restoreRevision(session.userId, id, revisionId);
    return ok({ note });
  } catch (e) {
    return handleError(e);
  }
}

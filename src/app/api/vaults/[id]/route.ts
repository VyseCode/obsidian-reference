import { objectId } from "@/lib/schemas";
import { getTree, deleteVault } from "@/lib/services/vault-service";
import { requireSession } from "@/lib/auth";
import { ok, handleError } from "@/lib/api";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: Request, ctx: Ctx) {
  try {
    const session = await requireSession();
    const { id } = await ctx.params;
    objectId.parse(id);
    const tree = await getTree(session.userId, id);
    return ok(tree);
  } catch (e) {
    return handleError(e);
  }
}

export async function DELETE(_req: Request, ctx: Ctx) {
  try {
    const session = await requireSession();
    const { id } = await ctx.params;
    objectId.parse(id);
    await deleteVault(session.userId, id);
    return ok({ deleted: true });
  } catch (e) {
    return handleError(e);
  }
}

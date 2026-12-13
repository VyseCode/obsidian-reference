import { objectId } from "@/lib/schemas";
import { getNoteLinks } from "@/lib/services/vault-service";
import { requireSession } from "@/lib/auth";
import { ok, handleError } from "@/lib/api";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: Request, ctx: Ctx) {
  try {
    const session = await requireSession();
    const { id } = await ctx.params;
    objectId.parse(id);
    const links = await getNoteLinks(session.userId, id);
    return ok(links);
  } catch (e) {
    return handleError(e);
  }
}

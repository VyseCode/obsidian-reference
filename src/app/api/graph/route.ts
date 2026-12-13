import { graphQuerySchema } from "@/lib/schemas";
import { getGraph } from "@/lib/services/vault-service";
import { requireSession } from "@/lib/auth";
import { ok, handleError } from "@/lib/api";

export async function GET(request: Request) {
  try {
    const session = await requireSession();
    const url = new URL(request.url);
    const parsed = graphQuerySchema.parse({
      vaultId: url.searchParams.get("vaultId") ?? undefined,
      tag: url.searchParams.get("tag") ?? undefined,
      focus: url.searchParams.get("focus") ?? undefined,
    });
    const graph = await getGraph(session.userId, parsed.vaultId, {
      tag: parsed.tag,
      focusId: parsed.focus,
    });
    return ok(graph);
  } catch (e) {
    return handleError(e);
  }
}

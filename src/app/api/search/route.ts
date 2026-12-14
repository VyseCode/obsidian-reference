import { searchQuerySchema } from "@/lib/schemas";
import { searchNotes } from "@/lib/services/vault-service";
import { requireSession } from "@/lib/auth";
import { ok, handleError } from "@/lib/api";
import { clampLimit, clampPage } from "@/lib/pagination";

export async function GET(request: Request) {
  try {
    const session = await requireSession();
    const url = new URL(request.url);
    const parsed = searchQuerySchema.parse({
      q: url.searchParams.get("q") ?? undefined,
      vaultId: url.searchParams.get("vaultId") ?? undefined,
      tag: url.searchParams.get("tag") ?? undefined,
      property: url.searchParams.get("property") ?? undefined,
      limit: url.searchParams.get("limit") ?? undefined,
      page: url.searchParams.get("page") ?? undefined,
    });
    if (!parsed.vaultId) {
      return ok({ items: [], total: 0 });
    }
    const limit = clampLimit(parsed.limit != null ? String(parsed.limit) : null, 20, 50);
    const page = clampPage(parsed.page != null ? String(parsed.page) : null);
    const result = await searchNotes(session.userId, parsed.vaultId, parsed.q ?? "", {
      limit,
      page,
      property: parsed.property,
    });
    return ok(result, 200, { limit, page, total: result.total });
  } catch (e) {
    return handleError(e);
  }
}

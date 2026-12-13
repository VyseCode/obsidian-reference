import { objectId } from "@/lib/schemas";
import { getTags } from "@/lib/services/vault-service";
import { requireSession } from "@/lib/auth";
import { ok, handleError } from "@/lib/api";

export async function GET(request: Request) {
  try {
    const session = await requireSession();
    const url = new URL(request.url);
    const vaultId = url.searchParams.get("vaultId") ?? "";
    objectId.parse(vaultId);
    const tags = await getTags(session.userId, vaultId);
    return ok({ tags });
  } catch (e) {
    return handleError(e);
  }
}

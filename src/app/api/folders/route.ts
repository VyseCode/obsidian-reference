import { createFolderSchema } from "@/lib/schemas";
import { createFolder } from "@/lib/services/vault-service";
import { requireSession } from "@/lib/auth";
import { ok, handleError, readJson } from "@/lib/api";

export async function POST(request: Request) {
  try {
    const session = await requireSession();
    const body = createFolderSchema.parse(await readJson(request));
    const folder = await createFolder(session.userId, body);
    return ok({ folder }, 201);
  } catch (e) {
    return handleError(e);
  }
}

import { createNoteSchema } from "@/lib/schemas";
import { createNote } from "@/lib/services/vault-service";
import { requireSession } from "@/lib/auth";
import { ok, handleError, readJson } from "@/lib/api";

export async function POST(request: Request) {
  try {
    const session = await requireSession();
    const body = createNoteSchema.parse(await readJson(request));
    const note = await createNote(session.userId, body);
    return ok({ note }, 201);
  } catch (e) {
    return handleError(e);
  }
}

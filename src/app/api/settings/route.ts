import { settingsSchema } from "@/lib/schemas";
import { updateSettings } from "@/lib/services/auth-service";
import { requireSession } from "@/lib/auth";
import { ok, handleError, readJson } from "@/lib/api";

export async function PATCH(request: Request) {
  try {
    const session = await requireSession();
    const body = settingsSchema.parse(await readJson(request));
    const user = await updateSettings(session.userId, body);
    return ok({ user });
  } catch (e) {
    return handleError(e);
  }
}

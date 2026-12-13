import { changePasswordSchema } from "@/lib/schemas";
import { changePassword } from "@/lib/services/auth-service";
import { requireSession } from "@/lib/auth";
import { ok, handleError, readJson } from "@/lib/api";

export async function POST(request: Request) {
  try {
    const session = await requireSession();
    const body = changePasswordSchema.parse(await readJson(request));
    await changePassword(session.userId, body.currentPassword, body.newPassword);
    return ok({ changed: true });
  } catch (e) {
    return handleError(e);
  }
}

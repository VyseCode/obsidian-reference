import { getSession } from "@/lib/auth";
import { getUserById } from "@/lib/services/auth-service";
import { ok, handleError } from "@/lib/api";

export async function GET() {
  try {
    const session = await getSession();
    if (!session) return ok({ user: null });
    const user = await getUserById(session.userId);
    return ok({ user });
  } catch (e) {
    return handleError(e);
  }
}

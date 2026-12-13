import { registerSchema } from "@/lib/schemas";
import { registerUser } from "@/lib/services/auth-service";
import { createVault } from "@/lib/services/vault-service";
import { signSession, sessionCookieOptions, SESSION_COOKIE } from "@/lib/auth";
import { ok, handleError, readJson } from "@/lib/api";

export async function POST(request: Request) {
  try {
    const body = registerSchema.parse(await readJson(request));
    const user = await registerUser(body);
    await createVault(user.id, "My Vault");
    const token = await signSession({ userId: user.id, email: user.email });
    const res = ok({ user }, 201);
    res.cookies.set(SESSION_COOKIE, token, sessionCookieOptions());
    return res;
  } catch (e) {
    return handleError(e);
  }
}

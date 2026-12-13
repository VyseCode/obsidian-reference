import { loginSchema } from "@/lib/schemas";
import { authenticate } from "@/lib/services/auth-service";
import { signSession, sessionCookieOptions, SESSION_COOKIE } from "@/lib/auth";
import { ok, handleError, readJson } from "@/lib/api";

export async function POST(request: Request) {
  try {
    const body = loginSchema.parse(await readJson(request));
    const user = await authenticate(body.email, body.password);
    const token = await signSession({ userId: user.id, email: user.email });
    const res = ok({ user });
    res.cookies.set(SESSION_COOKIE, token, sessionCookieOptions());
    return res;
  } catch (e) {
    return handleError(e);
  }
}

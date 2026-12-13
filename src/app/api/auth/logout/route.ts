import { ok, handleError } from "@/lib/api";
import { SESSION_COOKIE } from "@/lib/auth";

export async function POST() {
  try {
    const res = ok({ loggedOut: true });
    res.cookies.set(SESSION_COOKIE, "", { httpOnly: true, path: "/", maxAge: 0 });
    return res;
  } catch (e) {
    return handleError(e);
  }
}

import { dailyOpenSchema, captureSchema, dateParamSchema } from "@/lib/schemas";
import { openDailyNote, getDailyCalendar, quickCapture, todayKey } from "@/lib/services/vault-service";
import { getUserById } from "@/lib/services/auth-service";
import { requireSession } from "@/lib/auth";
import { ok, handleError, readJson } from "@/lib/api";

export async function GET(request: Request) {
  try {
    const session = await requireSession();
    const url = new URL(request.url);
    const parsed = dateParamSchema.parse({
      vaultId: url.searchParams.get("vaultId") ?? undefined,
      month: url.searchParams.get("month") ?? undefined,
    });
    const cal = await getDailyCalendar(session.userId, parsed.vaultId, parsed.month);
    return ok(cal);
  } catch (e) {
    return handleError(e);
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireSession();
    const body = dailyOpenSchema.parse(await readJson(request));
    const user = await getUserById(session.userId);
    const note = await openDailyNote(session.userId, body.vaultId, body.date ?? todayKey(), user?.dailyFolder ?? "Journal");
    return ok({ note }, 201);
  } catch (e) {
    return handleError(e);
  }
}

export async function PUT(request: Request) {
  try {
    const session = await requireSession();
    const body = captureSchema.parse(await readJson(request));
    const note = await quickCapture(session.userId, body.vaultId, body.text);
    return ok({ note }, 201);
  } catch (e) {
    return handleError(e);
  }
}

import { createVaultSchema } from "@/lib/schemas";
import { listVaults, createVault } from "@/lib/services/vault-service";
import { requireSession } from "@/lib/auth";
import { ok, handleError, readJson } from "@/lib/api";

export async function GET() {
  try {
    const session = await requireSession();
    const vaults = await listVaults(session.userId);
    return ok({ vaults });
  } catch (e) {
    return handleError(e);
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireSession();
    const body = createVaultSchema.parse(await readJson(request));
    const vault = await createVault(session.userId, body.name);
    return ok({ vault }, 201);
  } catch (e) {
    return handleError(e);
  }
}

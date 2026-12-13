import { objectId, createTemplateSchema } from "@/lib/schemas";
import { listTemplates, createTemplate } from "@/lib/services/template-canvas-service";
import { requireSession } from "@/lib/auth";
import { ok, handleError, readJson } from "@/lib/api";

export async function GET(request: Request) {
  try {
    const session = await requireSession();
    const url = new URL(request.url);
    const vaultId = url.searchParams.get("vaultId") ?? "";
    objectId.parse(vaultId);
    const templates = await listTemplates(session.userId, vaultId);
    return ok({ templates });
  } catch (e) {
    return handleError(e);
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireSession();
    const body = createTemplateSchema.parse(await readJson(request));
    const template = await createTemplate(session.userId, body);
    return ok({ template }, 201);
  } catch (e) {
    return handleError(e);
  }
}

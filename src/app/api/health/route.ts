import { connectDB } from "@/lib/db";
import { ok, handleError } from "@/lib/api";

export async function GET() {
  try {
    await connectDB();
    return ok({ status: "ok", db: "connected", service: "mindvault" });
  } catch (e) {
    return handleError(e);
  }
}

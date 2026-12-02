import { timingSafeEqual } from "node:crypto";
import { fail, ok } from "@/server/api";
import { serverEnv } from "@/server/env";
import { log } from "@/server/log";
import { runRetention } from "@/server/services/account";

export const dynamic = "force-dynamic";

/** Daily data-retention job (configured in vercel.json). */
export async function GET(req: Request) {
  const secret = serverEnv().CRON_SECRET;
  const provided = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  const a = Buffer.from(provided);
  const b = Buffer.from(secret ?? "");
  if (!secret || a.length !== b.length || !timingSafeEqual(a, b)) return fail(401, "unauthorized", "Unauthorized");
  const result = await runRetention();
  log.info("cron.retention", result);
  return ok(result);
}

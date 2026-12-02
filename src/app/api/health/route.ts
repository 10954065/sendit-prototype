import { sql } from "drizzle-orm";
import { getDb } from "@/server/db";
import { ok, fail } from "@/server/api";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await getDb().execute(sql`SELECT 1`);
    return ok({ status: "ok", time: new Date().toISOString() });
  } catch {
    return fail(503, "db_unavailable", "Database unavailable");
  }
}

import { z } from "zod";
import { ok, parseJson, route } from "@/server/api";
import { requireApiRole } from "@/server/auth/viewer";
import { resolveAppeal } from "@/server/services/moderation";

const schema = z.object({ decision: z.enum(["upheld", "overturned"]), note: z.string().trim().min(3).max(500) });

export const PATCH = route(async (req, ctx) => {
  const actor = await requireApiRole(["admin"]);
  const { id = "" } = await ctx.params;
  const { decision, note } = await parseJson(req, schema);
  await resolveAppeal({ id: actor.user.id, role: actor.role }, id, decision, note);
  return ok({ id, decision });
});

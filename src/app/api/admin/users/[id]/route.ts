import { z } from "zod";
import { ok, parseJson, route } from "@/server/api";
import { requireApiRole } from "@/server/auth/viewer";
import { setUserStatus } from "@/server/services/moderation";

const schema = z.object({
  decision: z.enum(["warn", "suspend", "ban", "reinstate"]),
  reason: z.string().trim().min(5, "Give a short reason").max(500),
});

export const PATCH = route(async (req, ctx) => {
  const actor = await requireApiRole();
  const { id = "" } = await ctx.params;
  const { decision, reason } = await parseJson(req, schema);
  await setUserStatus({ id: actor.user.id, role: actor.role }, id, decision, reason);
  return ok({ id, decision });
});

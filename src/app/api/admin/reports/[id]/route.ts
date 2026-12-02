import { z } from "zod";
import { ok, parseJson, route } from "@/server/api";
import { requireApiRole } from "@/server/auth/viewer";
import { resolveReport } from "@/server/services/moderation";

const schema = z.object({
  content: z.enum(["dismiss", "hide", "remove", "restore"]),
  user: z.enum(["none", "warn", "suspend", "ban"]).default("none"),
  note: z.string().trim().min(3, "Add a short note").max(500),
});

export const PATCH = route(async (req, ctx) => {
  const actor = await requireApiRole();
  const { id = "" } = await ctx.params;
  const decision = await parseJson(req, schema);
  await resolveReport({ id: actor.user.id, role: actor.role }, id, decision);
  return ok({ id, resolved: true });
});

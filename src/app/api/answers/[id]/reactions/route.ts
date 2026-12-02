import { ok, parseJson, route } from "@/server/api";
import { requireApiProfile } from "@/server/auth/viewer";
import { react, unreact } from "@/server/services/answers";
import { reactionSchema } from "@/lib/validation";

export const PUT = route(async (req, ctx) => {
  const viewer = await requireApiProfile();
  const { id = "" } = await ctx.params;
  const { kind } = await parseJson(req, reactionSchema);
  await react(viewer.user.id, id, kind);
  return ok({ kind });
});

export const DELETE = route(async (_req, ctx) => {
  const viewer = await requireApiProfile();
  const { id = "" } = await ctx.params;
  await unreact(viewer.user.id, id);
  return ok({ kind: null });
});

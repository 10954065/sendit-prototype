import { ok, parseJson, route } from "@/server/api";
import { requireApiProfile } from "@/server/auth/viewer";
import { deletePrompt, setPromptActive } from "@/server/services/prompts";
import { promptUpdateSchema } from "@/lib/validation";

export const PATCH = route(async (req, ctx) => {
  const viewer = await requireApiProfile({ allowSuspended: true });
  const { id = "" } = await ctx.params;
  const { active } = await parseJson(req, promptUpdateSchema);
  const p = await setPromptActive(viewer.user.id, id, active);
  return ok({ id: p.id, active: p.active });
});

export const DELETE = route(async (_req, ctx) => {
  const viewer = await requireApiProfile({ allowSuspended: true });
  const { id = "" } = await ctx.params;
  await deletePrompt(viewer.user.id, id);
  return ok({ deleted: true });
});

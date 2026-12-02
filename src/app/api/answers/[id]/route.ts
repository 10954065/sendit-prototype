import { ok, parseJson, route } from "@/server/api";
import { requireApiProfile } from "@/server/auth/viewer";
import { deleteAnswer, updateAnswer } from "@/server/services/answers";
import { answerUpdateSchema } from "@/lib/validation";

export const PATCH = route(async (req, ctx) => {
  const viewer = await requireApiProfile();
  const { id = "" } = await ctx.params;
  const patch = await parseJson(req, answerUpdateSchema);
  const a = await updateAnswer(viewer.user.id, id, patch);
  return ok({ id: a.id, visibility: a.visibility });
});

export const DELETE = route(async (_req, ctx) => {
  const viewer = await requireApiProfile({ allowSuspended: true });
  const { id = "" } = await ctx.params;
  await deleteAnswer(viewer.user.id, id);
  return ok({ deleted: true });
});

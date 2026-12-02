import { ok, parseJson, route } from "@/server/api";
import { requireApiProfile } from "@/server/auth/viewer";
import { applyInboxAction, deleteInboxMessage, getInboxMessage } from "@/server/services/inbox";
import { inboxActionSchema } from "@/lib/validation";

export const GET = route(async (_req, ctx) => {
  const viewer = await requireApiProfile({ allowSuspended: true });
  const { id = "" } = await ctx.params;
  return ok(await getInboxMessage(viewer.user.id, id));
});

export const PATCH = route(async (req, ctx) => {
  const viewer = await requireApiProfile({ allowSuspended: true });
  const { id = "" } = await ctx.params;
  const { action } = await parseJson(req, inboxActionSchema);
  await getInboxMessage(viewer.user.id, id);
  await applyInboxAction(viewer.user.id, id, action);
  return ok({ id, action });
});

export const DELETE = route(async (_req, ctx) => {
  const viewer = await requireApiProfile({ allowSuspended: true });
  const { id = "" } = await ctx.params;
  await getInboxMessage(viewer.user.id, id);
  await deleteInboxMessage(viewer.user.id, id);
  return ok({ id, deleted: true });
});

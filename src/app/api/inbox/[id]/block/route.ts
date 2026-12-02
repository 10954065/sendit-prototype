import { ok, route } from "@/server/api";
import { requireApiProfile } from "@/server/auth/viewer";
import { blockSender } from "@/server/services/inbox";

export const POST = route(async (_req, ctx) => {
  const viewer = await requireApiProfile({ allowSuspended: true });
  const { id = "" } = await ctx.params;
  await blockSender(viewer.user.id, id);
  return ok({ blocked: true });
});

import { ok, route } from "@/server/api";
import { requireApiProfile } from "@/server/auth/viewer";
import { clearBlocks } from "@/server/services/inbox";

export const DELETE = route(async () => {
  const viewer = await requireApiProfile({ allowSuspended: true });
  await clearBlocks(viewer.user.id);
  return ok({ cleared: true });
});

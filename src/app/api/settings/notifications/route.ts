import { ok, parseJson, route } from "@/server/api";
import { requireApiProfile } from "@/server/auth/viewer";
import { updateNotificationPrefs } from "@/server/services/notifications";
import { notificationPrefsSchema } from "@/lib/validation";

export const PATCH = route(async (req) => {
  const viewer = await requireApiProfile({ allowSuspended: true });
  const patch = await parseJson(req, notificationPrefsSchema);
  return ok(await updateNotificationPrefs(viewer.user.id, patch));
});

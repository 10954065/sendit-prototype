import { ok, route } from "@/server/api";
import { requireApiProfile } from "@/server/auth/viewer";
import { unreadCount } from "@/server/services/inbox";
import { unreadNotificationCount } from "@/server/services/notifications";

/** Polled by the app shell (polling realtime provider). */
export const GET = route(async () => {
  const viewer = await requireApiProfile({ allowSuspended: true });
  const [messages, notifications] = await Promise.all([unreadCount(viewer.user.id), unreadNotificationCount(viewer.user.id)]);
  return ok({ messages, notifications });
});

import { ok, route } from "@/server/api";
import { requireApiProfile } from "@/server/auth/viewer";
import { listNotifications, markAllNotificationsRead } from "@/server/services/notifications";

export const GET = route(async (req) => {
  const viewer = await requireApiProfile({ allowSuspended: true });
  const before = req.nextUrl.searchParams.get("before");
  const date = before ? new Date(before) : undefined;
  const items = await listNotifications(viewer.user.id, date && !Number.isNaN(date.getTime()) ? date : undefined);
  return ok({ items: items.map((n) => ({ ...n, createdAt: n.createdAt.toISOString(), readAt: n.readAt?.toISOString() ?? null })) });
});

export const POST = route(async () => {
  const viewer = await requireApiProfile({ allowSuspended: true });
  await markAllNotificationsRead(viewer.user.id);
  return ok({ read: true });
});

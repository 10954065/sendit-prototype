import { ok, parseQuery, route } from "@/server/api";
import { requireApiProfile } from "@/server/auth/viewer";
import { listInbox } from "@/server/services/inbox";
import { inboxFilterSchema } from "@/lib/validation";

export const GET = route(async (req) => {
  const viewer = await requireApiProfile({ allowSuspended: true });
  const query = parseQuery(req, inboxFilterSchema);
  return ok(await listInbox(viewer.user.id, query));
});

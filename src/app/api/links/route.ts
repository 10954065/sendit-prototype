import { ok, route } from "@/server/api";
import { requireApiProfile } from "@/server/auth/viewer";
import { regenerateLink } from "@/server/services/profiles";

export const POST = route(async () => {
  const viewer = await requireApiProfile();
  return ok(await regenerateLink(viewer.user.id));
});

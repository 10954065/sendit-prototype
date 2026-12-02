import { ok, route } from "@/server/api";
import { requireApiProfile } from "@/server/auth/viewer";
import { regenerateLink } from "@/server/services/profiles";
import { enforce, scaled } from "@/server/services/rate-limit";

export const POST = route(async () => {
  const viewer = await requireApiProfile();
  await enforce(scaled({ name: "link:regen", limit: 10, windowSeconds: 86400 }), viewer.user.id, "You've made a lot of new links today. Try again tomorrow.");
  return ok(await regenerateLink(viewer.user.id));
});

import { ok, parseJson, route } from "@/server/api";
import { requireApiProfile } from "@/server/auth/viewer";
import { toPublicProfile, updateProfile } from "@/server/services/profiles";
import { profileUpdateSchema } from "@/lib/validation";

export const PATCH = route(async (req) => {
  const viewer = await requireApiProfile();
  const patch = await parseJson(req, profileUpdateSchema);
  const profile = await updateProfile(viewer.user.id, patch);
  return ok(toPublicProfile(profile));
});

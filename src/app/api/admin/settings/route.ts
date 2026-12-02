import { ok, parseJson, route } from "@/server/api";
import { requireApiRole } from "@/server/auth/viewer";
import { audit } from "@/server/services/audit";
import { getSettings, platformSettingsSchema, updateSettings } from "@/server/services/settings";

export const GET = route(async () => {
  await requireApiRole(["admin"]);
  return ok(await getSettings());
});

export const PUT = route(async (req) => {
  const actor = await requireApiRole(["admin"]);
  const patch = await parseJson(req, platformSettingsSchema.partial());
  const next = await updateSettings(patch, actor.user.id);
  await audit({ actorId: actor.user.id, action: "settings.update", targetType: "platform", metadata: { changed: Object.keys(patch) } });
  return ok(next);
});

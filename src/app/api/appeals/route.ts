import { ok, parseJson, route } from "@/server/api";
import { requireApiProfile } from "@/server/auth/viewer";
import { createAppeal } from "@/server/services/moderation";
import { appealSchema } from "@/lib/validation";

export const POST = route(async (req) => {
  const viewer = await requireApiProfile({ allowSuspended: true });
  const input = await parseJson(req, appealSchema);
  const appeal = await createAppeal(viewer.user.id, input);
  return ok({ id: appeal?.id }, { status: 201 });
});

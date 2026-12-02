import { ok, parseJson, route } from "@/server/api";
import { requireApiProfile } from "@/server/auth/viewer";
import { createPrompt, listPrompts } from "@/server/services/prompts";
import { promptCreateSchema } from "@/lib/validation";

export const GET = route(async () => {
  const viewer = await requireApiProfile({ allowSuspended: true });
  return ok({ items: await listPrompts(viewer.user.id) });
});

/** Create a shareable post (e.g. "confession time 🤫") with its own reply link. */
export const POST = route(async (req) => {
  const viewer = await requireApiProfile();
  const input = await parseJson(req, promptCreateSchema);
  const p = await createPrompt(viewer.user.id, input);
  return ok({ id: p.id, code: p.code, text: p.text, theme: p.theme }, { status: 201 });
});

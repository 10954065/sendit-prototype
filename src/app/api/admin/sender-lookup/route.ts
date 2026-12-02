import { z } from "zod";
import { ok, parseJson, route } from "@/server/api";
import { requireApiRole } from "@/server/auth/viewer";
import { lookupMessageSender } from "@/server/services/moderation";

const schema = z.object({ messageId: z.uuid(), justification: z.string().max(500) });

/** Break-glass, admin-only, always audited. See docs/SECURITY.md → Sender identity. */
export const POST = route(async (req) => {
  const actor = await requireApiRole(["admin"]);
  const { messageId, justification } = await parseJson(req, schema);
  return ok(await lookupMessageSender({ id: actor.user.id, role: actor.role }, messageId, justification));
});

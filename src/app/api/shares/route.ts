import { clientIp, ok, parseJson, route } from "@/server/api";
import { getViewer } from "@/server/auth/viewer";
import { hashIp } from "@/server/crypto";
import { recordShare } from "@/server/services/answers";
import { enforce, RULES, scaled } from "@/server/services/rate-limit";
import { shareEventSchema } from "@/lib/validation";

/** Share analytics: channel + target only. No device or network identifiers are stored. */
export const POST = route(async (req) => {
  await enforce(scaled(RULES.shareEvents), hashIp(clientIp(req)));
  const input = await parseJson(req, shareEventSchema);
  const viewer = await getViewer();
  await recordShare({ userId: viewer?.user.id ?? null, ...input });
  return ok({ recorded: true });
});

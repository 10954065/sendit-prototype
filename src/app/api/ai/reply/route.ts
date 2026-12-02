import { ok, parseJson, route } from "@/server/api";
import { requireApiProfile } from "@/server/auth/viewer";
import { AiError } from "@/server/ai/groq";
import { suggestReplies } from "@/server/ai/service";
import { ApiError } from "@/server/errors";
import { getInboxMessage } from "@/server/services/inbox";
import { enforce, RULES, scaled } from "@/server/services/rate-limit";
import { aiReplySchema } from "@/lib/validation";

/** AI reply suggestions. Only the message text is sent to the model, never names, ids or metadata. */
export const POST = route(async (req) => {
  const viewer = await requireApiProfile();
  const { messageId, style, draft } = await parseJson(req, aiReplySchema);
  const message = await getInboxMessage(viewer.user.id, messageId);
  await enforce(scaled(RULES.aiGlobalPerMinute), "global", "Lots of people are using AI right now. Try again in a minute.");
  await enforce(scaled(RULES.aiPerUser), viewer.user.id, "You've used a lot of AI this hour. Take a breather and try again later.");
  try {
    return ok({ suggestions: await suggestReplies(viewer.user.id, message.body, style, draft) });
  } catch (error) {
    if (error instanceof AiError) {
      const status = error.code === "rate_limited" ? 429 : error.code === "not_configured" || error.code === "disabled" ? 503 : 502;
      throw new ApiError(status, `ai_${error.code}`, error.code === "not_configured" ? "AI suggestions aren't available right now. You can still write your own answer." : error.message);
    }
    throw error;
  }
});

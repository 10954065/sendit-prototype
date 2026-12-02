import { ok, parseJson, route } from "@/server/api";
import { requireApiProfile } from "@/server/auth/viewer";
import { generateQuestions } from "@/server/ai/service";
import { enforce, RULES, scaled } from "@/server/services/rate-limit";
import { aiQuestionSchema } from "@/lib/validation";

export const POST = route(async (req) => {
  const viewer = await requireApiProfile();
  const { category } = await parseJson(req, aiQuestionSchema);
  await enforce(scaled(RULES.aiGlobalPerMinute), "global", "Lots of people are using AI right now. Try again in a minute.");
  await enforce(scaled(RULES.aiPerUser), viewer.user.id, "You've used a lot of AI this hour. Take a breather and try again later.");
  return ok(await generateQuestions(viewer.user.id, category));
});

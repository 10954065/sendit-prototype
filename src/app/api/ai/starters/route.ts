import { ok, route } from "@/server/api";
import { requireApiProfile } from "@/server/auth/viewer";
import { generateStarters } from "@/server/ai/service";
import { enforce, RULES, scaled } from "@/server/services/rate-limit";

export const POST = route(async () => {
  const viewer = await requireApiProfile();
  await enforce(scaled(RULES.aiGlobalPerMinute), "global", "Lots of people are using AI right now. Try again in a minute.");
  await enforce(scaled(RULES.aiPerUser), viewer.user.id, "You've used a lot of AI this hour. Take a breather and try again later.");
  return ok(await generateStarters(viewer.user.id));
});

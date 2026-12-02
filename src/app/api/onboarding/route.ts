import { ok, parseJson, route } from "@/server/api";
import { requireApiViewer } from "@/server/auth/viewer";
import { completeOnboarding } from "@/server/services/profiles";
import { onboardingSchema } from "@/lib/validation";
import { z } from "zod";

const schema = onboardingSchema.extend({ ref: z.string().max(32).optional() });

export const POST = route(async (req) => {
  const viewer = await requireApiViewer();
  const input = await parseJson(req, schema);
  const profile = await completeOnboarding(viewer.user.id, { ...input, referredByUsername: input.ref });
  return ok({ username: profile.username });
});

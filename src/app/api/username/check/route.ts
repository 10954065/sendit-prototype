import { clientIp, ok, route } from "@/server/api";
import { getViewer } from "@/server/auth/viewer";
import { hashIp } from "@/server/crypto";
import { isUsernameAvailable } from "@/server/services/profiles";
import { enforce, RULES, scaled } from "@/server/services/rate-limit";
import { normalizeUsername, usernameProblem } from "@/lib/validation";

export const GET = route(async (req) => {
  await enforce(scaled(RULES.usernameCheck), hashIp(clientIp(req)));
  const raw = req.nextUrl.searchParams.get("u") ?? "";
  const username = normalizeUsername(raw);
  const problem = usernameProblem(username);
  if (problem) return ok({ username, available: false, reason: problem });
  const viewer = await getViewer();
  const available = await isUsernameAvailable(username, viewer?.user.id);
  return ok({ username, available, reason: available ? null : "taken" });
});

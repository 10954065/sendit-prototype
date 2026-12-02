import { ok, route } from "@/server/api";
import { requireApiRole } from "@/server/auth/viewer";
import { searchUsers } from "@/server/services/moderation";

export const GET = route(async (req) => {
  await requireApiRole();
  const q = (req.nextUrl.searchParams.get("q") ?? "").slice(0, 80);
  return ok({ users: await searchUsers(q) });
});

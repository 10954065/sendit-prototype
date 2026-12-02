import { eq } from "drizzle-orm";
import { z } from "zod";
import { ok, parseJson, route } from "@/server/api";
import { requireApiRole } from "@/server/auth/viewer";
import { getDb } from "@/server/db";
import { adminRoles, profiles } from "@/server/db/schema";
import { ApiError, notFound } from "@/server/errors";
import { audit } from "@/server/services/audit";
import { normalizeUsername } from "@/lib/validation";

const schema = z.object({ username: z.string().min(3).max(24), role: z.enum(["admin", "moderator", "none"]) });

export const PUT = route(async (req) => {
  const actor = await requireApiRole(["admin"]);
  const { username, role } = await parseJson(req, schema);
  const db = getDb();
  const target = await db.query.profiles.findFirst({ where: eq(profiles.username, normalizeUsername(username)), columns: { userId: true } });
  if (!target) throw notFound("User");
  if (target.userId === actor.user.id) throw new ApiError(422, "self_action", "You can't change your own role.");
  if (role === "none") await db.delete(adminRoles).where(eq(adminRoles.userId, target.userId));
  else
    await db
      .insert(adminRoles)
      .values({ userId: target.userId, role, grantedBy: actor.user.id })
      .onConflictDoUpdate({ target: adminRoles.userId, set: { role, grantedBy: actor.user.id, grantedAt: new Date() } });
  await audit({ actorId: actor.user.id, action: `role.${role}`, targetType: "user", targetId: target.userId });
  return ok({ username, role });
});

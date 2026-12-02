import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { ok, parseJson, route } from "@/server/api";
import { getAuth } from "@/server/auth/auth";
import { requireApiViewer } from "@/server/auth/viewer";
import { getDb } from "@/server/db";
import { account } from "@/server/db/schema";
import { ApiError } from "@/server/errors";
import { deleteAccount } from "@/server/services/account";
import { enforce, scaled } from "@/server/services/rate-limit";

const schema = z.object({ password: z.string().min(1).max(128), confirm: z.literal("DELETE") });

/** Permanent account deletion. Requires the current password and typing DELETE. */
export const DELETE = route(async (req) => {
  const viewer = await requireApiViewer();
  await enforce(scaled({ name: "account:delete", limit: 5, windowSeconds: 3600 }), viewer.user.id, "Too many attempts. Try again in an hour.");
  const { password } = await parseJson(req, schema);
  const cred = await getDb().query.account.findFirst({
    where: and(eq(account.userId, viewer.user.id), eq(account.providerId, "credential")),
    columns: { password: true },
  });
  const ctx = await getAuth().$context;
  const valid = cred?.password ? await ctx.password.verify({ hash: cred.password, password }) : false;
  if (!valid) throw new ApiError(403, "wrong_password", "That password isn't right.");
  await deleteAccount(viewer.user.id);
  const res = ok({ deleted: true });
  for (const name of ["lowkie.session_token", "__Secure-lowkie.session_token", "lowkie.session_data", "__Secure-lowkie.session_data"]) {
    res.cookies.delete(name);
  }
  return res;
});

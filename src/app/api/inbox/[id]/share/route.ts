import { z } from "zod";
import { ok, parseJson, route } from "@/server/api";
import { requireApiProfile } from "@/server/auth/viewer";
import { enforce, RULES, scaled } from "@/server/services/rate-limit";
import { shareReply, unshareReply } from "@/server/services/reply-shares";
import { appUrl } from "@/server/env";

const ShareBody = z.object({ withAnswer: z.boolean().optional() }).strict();

/**
 * Gives one of your replies a public link (/r/[code]) for your story. Same link every time.
 * Body (optional): { withAnswer: true } to share the whole conversation, your answer included.
 */
export const POST = route(async (req, ctx) => {
  const viewer = await requireApiProfile();
  const { id = "" } = await ctx.params;
  await enforce(scaled(RULES.replyShare), viewer.user.id, "You've shared a lot this hour. Try again later.");
  // The body is optional: plain "share this reply" sends none.
  const body = req.headers.get("content-length") === "0" || !req.headers.get("content-type")?.includes("json") ? {} : await parseJson(req, ShareBody);
  const { code } = await shareReply(viewer.user.id, id, { withAnswer: body.withAnswer });
  return ok({ code, url: `${appUrl()}/r/${code}` });
});

/** Turns the public link off; anyone opening it after sees that it's no longer shared. */
export const DELETE = route(async (_req, ctx) => {
  const viewer = await requireApiProfile({ allowSuspended: true });
  const { id = "" } = await ctx.params;
  await unshareReply(viewer.user.id, id);
  return ok({ code: null });
});

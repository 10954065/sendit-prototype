import { route } from "@/server/api";
import { requireApiRole } from "@/server/auth/viewer";
import { getPromptPhotoForModeration } from "@/server/services/post-photos";

/** Moderator view of a reported post's photo, available even after the post was removed. */
export const GET = route(async (_req, ctx) => {
  await requireApiRole();
  const { id = "" } = await ctx.params;
  const photo = await getPromptPhotoForModeration(id);
  if (!photo) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(photo.bytes), {
    headers: { "Content-Type": photo.mime, "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" },
  });
});

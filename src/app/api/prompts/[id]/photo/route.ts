import { ok, route } from "@/server/api";
import { requireApiProfile } from "@/server/auth/viewer";
import { ApiError } from "@/server/errors";
import { removePromptPhoto, setPromptPhoto } from "@/server/services/post-photos";
import { enforce, RULES, scaled } from "@/server/services/rate-limit";
import { LIMITS } from "@/lib/constants";

const TOO_BIG = "That photo is too big. Try a smaller one.";

/** Attach (or replace) the photo on one of your posts. */
export const POST = route(async (req, ctx) => {
  const viewer = await requireApiProfile();
  const { id = "" } = await ctx.params;
  await enforce(scaled(RULES.postPhotoUpload), viewer.user.id, "You've uploaded a lot of photos this hour. Try again later.");
  // Never buffer an unbounded body: require a declared length and cap it (multipart overhead allowed).
  const declared = Number(req.headers.get("content-length"));
  if (!Number.isFinite(declared) || declared <= 0) throw new ApiError(411, "length_required", "Upload size missing. Please try again.");
  if (declared > LIMITS.postPhotoMaxBytes + 16 * 1024) throw new ApiError(413, "file_too_large", TOO_BIG);
  const form = await req.formData().catch(() => null);
  const file = form?.get("photo");
  if (!(file instanceof File)) throw new ApiError(400, "missing_file", "Choose a photo to upload.");
  if (file.size > LIMITS.postPhotoMaxBytes) throw new ApiError(413, "file_too_large", TOO_BIG);
  const photoUrl = await setPromptPhoto(viewer.user.id, id, new Uint8Array(await file.arrayBuffer()));
  return ok({ photoUrl });
});

export const DELETE = route(async (_req, ctx) => {
  const viewer = await requireApiProfile({ allowSuspended: true });
  const { id = "" } = await ctx.params;
  await removePromptPhoto(viewer.user.id, id);
  return ok({ photoUrl: null });
});

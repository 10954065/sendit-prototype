import { ok, route } from "@/server/api";
import { requireApiProfile } from "@/server/auth/viewer";
import { ApiError } from "@/server/errors";
import { removeAvatar, setAvatar } from "@/server/services/profiles";
import { enforce, RULES, scaled } from "@/server/services/rate-limit";
import { LIMITS } from "@/lib/constants";

export const POST = route(async (req) => {
  const viewer = await requireApiProfile();
  await enforce(scaled(RULES.avatarUpload), viewer.user.id);
  // Never buffer an unbounded body: require a declared length and cap it (multipart overhead allowed).
  const declared = Number(req.headers.get("content-length"));
  if (!Number.isFinite(declared) || declared <= 0) throw new ApiError(411, "length_required", "Upload size missing. Please try again.");
  if (declared > LIMITS.avatarMaxBytes + 16 * 1024) throw new ApiError(413, "file_too_large", "Please choose an image under 300 KB.");
  const form = await req.formData().catch(() => null);
  const file = form?.get("avatar");
  if (!(file instanceof File)) throw new ApiError(400, "missing_file", "Choose an image to upload.");
  if (file.size > LIMITS.avatarMaxBytes) throw new ApiError(413, "file_too_large", "Please choose an image under 300 KB.");
  const url = await setAvatar(viewer.user.id, new Uint8Array(await file.arrayBuffer()));
  return ok({ avatarUrl: url });
});

export const DELETE = route(async () => {
  const viewer = await requireApiProfile();
  await removeAvatar(viewer.user.id);
  return ok({ avatarUrl: null });
});

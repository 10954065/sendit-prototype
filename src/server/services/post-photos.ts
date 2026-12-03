import "server-only";
import { and, eq } from "drizzle-orm";
import { LIMITS } from "@/lib/constants";
import { getDb } from "@/server/db";
import { profiles, promptPhotos, prompts } from "@/server/db/schema";
import { ApiError, notFound } from "@/server/errors";
import { sniffImageMime } from "./profiles";

/** Longest edge we keep. Story cards are 1080 wide, so anything bigger is wasted bytes. */
const MAX_EDGE = 1350;
const CODE_PATTERN = /^[a-z0-9]{4,12}$/;
const UUID_PATTERN = /^[0-9a-f-]{36}$/i;

export function promptPhotoUrl(p: { code: string; photoUpdatedAt: Date | null }): string | null {
  return p.photoUpdatedAt ? `/api/post-photo/${p.code}?v=${p.photoUpdatedAt.getTime()}` : null;
}

/** Validates by magic bytes, then re-encodes: strips EXIF/GPS and anything hidden in the file. */
async function normalizePhoto(bytes: Uint8Array): Promise<{ output: Buffer; width: number; height: number }> {
  if (bytes.byteLength === 0 || bytes.byteLength > LIMITS.postPhotoMaxBytes) {
    throw new ApiError(413, "file_too_large", "That photo is too big. Try a smaller one.");
  }
  if (!sniffImageMime(bytes)) throw new ApiError(415, "unsupported_type", "Use a PNG, JPEG or WebP photo.");
  try {
    // Loaded on demand (see profiles.ts setAvatar): keeps sharp out of every page's cold start.
    const { default: sharp } = await import("sharp");
    const { data, info } = await sharp(bytes, { limitInputPixels: 6000 * 6000 })
      .rotate()
      .resize(MAX_EDGE, MAX_EDGE, { fit: "inside", withoutEnlargement: true })
      .webp({ quality: 80 })
      .toBuffer({ resolveWithObject: true });
    return { output: data, width: info.width, height: info.height };
  } catch {
    throw new ApiError(415, "unsupported_type", "That photo couldn't be read. Try another one.");
  }
}

async function ownPromptId(userId: string, promptId: string): Promise<{ id: string; code: string }> {
  if (!UUID_PATTERN.test(promptId)) throw notFound("Post");
  const row = await getDb().query.prompts.findFirst({
    where: and(eq(prompts.id, promptId), eq(prompts.userId, userId)),
    columns: { id: true, code: true },
  });
  if (!row) throw notFound("Post");
  return row;
}

export async function setPromptPhoto(userId: string, promptId: string, bytes: Uint8Array): Promise<string> {
  const post = await ownPromptId(userId, promptId);
  const { output, width, height } = await normalizePhoto(bytes);
  const now = new Date();
  await getDb().transaction(async (tx) => {
    await tx
      .insert(promptPhotos)
      .values({ promptId: post.id, bytes: output, mime: "image/webp", width, height, createdAt: now })
      .onConflictDoUpdate({ target: promptPhotos.promptId, set: { bytes: output, mime: "image/webp", width, height, createdAt: now } });
    await tx.update(prompts).set({ photoUpdatedAt: now }).where(eq(prompts.id, post.id));
  });
  return promptPhotoUrl({ code: post.code, photoUpdatedAt: now }) ?? "";
}

export async function removePromptPhoto(userId: string, promptId: string): Promise<void> {
  const post = await ownPromptId(userId, promptId);
  await getDb().transaction(async (tx) => {
    await tx.delete(promptPhotos).where(eq(promptPhotos.promptId, post.id));
    await tx.update(prompts).set({ photoUpdatedAt: null }).where(eq(prompts.id, post.id));
  });
}

type PhotoBytes = { bytes: Buffer; mime: string };

/** Public: only photos of open posts by active accounts (a removed post's photo disappears with it). */
export async function getPublicPromptPhoto(code: string): Promise<PhotoBytes | null> {
  if (!CODE_PATTERN.test(code)) return null;
  const rows = await getDb()
    .select({ bytes: promptPhotos.bytes, mime: promptPhotos.mime, active: prompts.active, status: profiles.status })
    .from(prompts)
    .innerJoin(promptPhotos, eq(promptPhotos.promptId, prompts.id))
    .innerJoin(profiles, eq(profiles.userId, prompts.userId))
    .where(eq(prompts.code, code))
    .limit(1);
  const r = rows[0];
  if (!r || !r.active || r.status !== "active") return null;
  return { bytes: r.bytes, mime: r.mime };
}

/** Moderators must see a reported photo even after the post was closed or removed. */
export async function getPromptPhotoForModeration(promptId: string): Promise<PhotoBytes | null> {
  if (!UUID_PATTERN.test(promptId)) return null;
  const row = await getDb().query.promptPhotos.findFirst({
    where: eq(promptPhotos.promptId, promptId),
    columns: { bytes: true, mime: true },
  });
  return row ?? null;
}

export async function promptHasPhoto(promptId: string): Promise<boolean> {
  if (!UUID_PATTERN.test(promptId)) return false;
  const row = await getDb().query.promptPhotos.findFirst({ where: eq(promptPhotos.promptId, promptId), columns: { promptId: true } });
  return Boolean(row);
}

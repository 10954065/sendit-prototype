import { eq } from "drizzle-orm";
import sharp from "sharp";
import { beforeEach, describe, expect, it } from "vitest";
import { getDb } from "@/server/db";
import { promptPhotos, prompts } from "@/server/db/schema";
import { getPromptPhotoForModeration, getPublicPromptPhoto, removePromptPhoto, setPromptPhoto } from "@/server/services/post-photos";
import { createPrompt, deletePrompt, listPrompts, setPromptActive } from "@/server/services/prompts";
import { LIMITS } from "@/lib/constants";
import { createUser, resetVolatile } from "./helpers";

beforeEach(resetVolatile);

/** A large JPEG carrying EXIF metadata (the kind phones attach, including location). */
async function cameraPhoto(): Promise<Uint8Array> {
  const buf = await sharp({ create: { width: 2400, height: 3200, channels: 3, background: { r: 30, g: 140, b: 220 } } })
    .jpeg({ quality: 70 })
    .withExif({ IFD0: { Make: "PhoneCo", Model: "Snapper 9", Copyright: "secret-location-marker" } })
    .toBuffer();
  return new Uint8Array(buf);
}

describe("post photos", () => {
  it("re-encodes to WebP, strips metadata, downsizes, and shows on the post", async () => {
    const owner = await createUser();
    const post = await createPrompt(owner.id, { text: "rate my fit 👀", theme: "romantic" });
    const url = await setPromptPhoto(owner.id, post.id, await cameraPhoto());
    expect(url).toMatch(new RegExp(`^/api/post-photo/${post.code}\\?v=\\d+$`));

    const stored = await getPublicPromptPhoto(post.code);
    expect(stored?.mime).toBe("image/webp");
    const meta = await sharp(stored!.bytes).metadata();
    expect(meta.format).toBe("webp");
    expect(Math.max(meta.width ?? 0, meta.height ?? 0)).toBeLessThanOrEqual(1350);
    expect(meta.exif).toBeUndefined();
    expect(stored!.bytes.includes(Buffer.from("secret-location-marker"))).toBe(false);

    const [summary] = await listPrompts(owner.id);
    expect(summary?.photoUrl).toBe(url);
  });

  it("only the post's owner can attach or remove its photo", async () => {
    const owner = await createUser();
    const other = await createUser();
    const post = await createPrompt(owner.id, { text: "ask me anything", theme: "gradient" });
    await expect(setPromptPhoto(other.id, post.id, await cameraPhoto())).rejects.toMatchObject({ status: 404 });
    await setPromptPhoto(owner.id, post.id, await cameraPhoto());
    await expect(removePromptPhoto(other.id, post.id)).rejects.toMatchObject({ status: 404 });
    expect(await getPublicPromptPhoto(post.code)).not.toBeNull();
  });

  it("refuses files that are not images and files that are too big", async () => {
    const owner = await createUser();
    const post = await createPrompt(owner.id, { text: "confession time", theme: "dark" });
    const html = new TextEncoder().encode("<html><script>alert(1)</script></html>");
    await expect(setPromptPhoto(owner.id, post.id, html)).rejects.toMatchObject({ status: 415 });
    await expect(setPromptPhoto(owner.id, post.id, new Uint8Array(LIMITS.postPhotoMaxBytes + 1))).rejects.toMatchObject({ status: 413 });
    expect(await getPublicPromptPhoto(post.code)).toBeNull();
  });

  it("a closed post stops serving its photo publicly, but moderators can still see it", async () => {
    const owner = await createUser();
    const post = await createPrompt(owner.id, { text: "who's your crush", theme: "playful" });
    await setPromptPhoto(owner.id, post.id, await cameraPhoto());
    await setPromptActive(owner.id, post.id, false);
    expect(await getPublicPromptPhoto(post.code)).toBeNull();
    expect(await getPromptPhotoForModeration(post.id)).not.toBeNull();
  });

  it("removing the photo or deleting the post removes the stored bytes", async () => {
    const owner = await createUser();
    const a = await createPrompt(owner.id, { text: "tell me a secret", theme: "bold" });
    await setPromptPhoto(owner.id, a.id, await cameraPhoto());
    await removePromptPhoto(owner.id, a.id);
    expect((await getDb().query.prompts.findFirst({ where: eq(prompts.id, a.id) }))?.photoUpdatedAt).toBeNull();
    expect(await getPromptPhotoForModeration(a.id)).toBeNull();

    const b = await createPrompt(owner.id, { text: "rate me", theme: "light" });
    await setPromptPhoto(owner.id, b.id, await cameraPhoto());
    await deletePrompt(owner.id, b.id);
    expect(await getDb().query.promptPhotos.findFirst({ where: eq(promptPhotos.promptId, b.id) })).toBeUndefined();
  });
});

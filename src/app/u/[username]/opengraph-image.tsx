import { avatarDataUri, profilePreviewImage, sitePreviewImage } from "@/server/og/share-cards";
import { findActiveProfileByUsername } from "@/server/services/profiles";
import { appUrl } from "@/server/env";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "Send me an anonymous message on Lowkie";

/** Link preview for a profile / send link: photo, name, their question and a "type something" box. */
export default async function Image({ params }: { params: Promise<{ username: string }> }) {
  const { username } = await params;
  const host = new URL(appUrl()).host;
  const p = await findActiveProfileByUsername(username);
  if (!p) return sitePreviewImage(host);
  return profilePreviewImage(
    { displayName: p.displayName, username: p.username, prompt: p.prompt, avatar: await avatarDataUri(p.avatar) },
    host,
  );
}

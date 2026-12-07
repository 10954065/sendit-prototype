import { getPublicAnswer } from "@/server/services/answers";
import { linkPreviewImage, sitePreviewImage } from "@/server/og/share-cards";
import { appUrl } from "@/server/env";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "An anonymous message answered on Lowkie";

/** Link preview for a public answer: the question faded, the answer big, in the chosen style. */
export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const host = new URL(appUrl()).host;
  const a = await getPublicAnswer(id, null);
  if (!a) return sitePreviewImage(host);
  return linkPreviewImage(
    { kicker: "Anonymous message", context: a.question, main: a.body, handle: `@${a.author.username}`, themeId: a.theme },
    "Ask me anything 👀",
    host,
  );
}

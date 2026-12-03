import { stickerImage, type ShareCardContent } from "@/server/og/share-cards";
import { getPublicAnswer } from "@/server/services/answers";
import { findActiveProfileByUsername } from "@/server/services/profiles";
import { findOpenPromptByCode } from "@/server/services/prompts";
import { getPublicReply } from "@/server/services/reply-shares";

/**
 * Snapchat stickers (the card Snapchat puts on the camera when someone shares a Lowkie link,
 * read from the page's snapchat:sticker tag). Only public content, same rules as the pages.
 */
async function contentFor(kind: string, key: string): Promise<ShareCardContent | null> {
  if (kind === "reply") {
    const r = await getPublicReply(key);
    return r ? { kicker: r.prompt ? "Anonymous reply" : "Anonymous", context: r.prompt, main: r.body, handle: `@${r.username}` } : null;
  }
  if (kind === "post") {
    const p = await findOpenPromptByCode(key.toLowerCase());
    return p ? { kicker: "Reply anonymously", main: p.text, handle: `@${p.username}`, themeId: p.theme } : null;
  }
  if (kind === "profile") {
    const p = await findActiveProfileByUsername(key);
    return p ? { kicker: "Ask me", main: p.prompt || "Send me an anonymous message 👀", handle: `@${p.username}` } : null;
  }
  if (kind === "answer") {
    const a = await getPublicAnswer(key, null);
    return a ? { kicker: "Answered", context: a.question, main: a.body, handle: `@${a.author.username}` } : null;
  }
  return null;
}

export async function GET(_req: Request, ctx: { params: Promise<{ kind: string; key: string }> }) {
  const { kind, key } = await ctx.params;
  const content = await contentFor(kind, key);
  if (!content) return new Response("Not found", { status: 404, headers: { "Cache-Control": "public, max-age=60" } });
  return stickerImage(content);
}

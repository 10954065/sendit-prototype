import { appUrl } from "@/server/env";
import { conversationPreviewImage, linkPreviewImage } from "@/server/og/share-cards";
import { getPublicReply } from "@/server/services/reply-shares";

/** Link-preview image for a shared reply (WhatsApp, iMessage, X, Facebook, Telegram unfurls). */
export async function GET(_req: Request, ctx: { params: Promise<{ code: string }> }) {
  const { code } = await ctx.params;
  const r = await getPublicReply(code);
  const host = new URL(appUrl()).host;
  if (!r) return linkPreviewImage({ kicker: "Lowkie", main: "Send me an anonymous message 👀", handle: "Lowkie" }, "Get your own link", host);
  if (r.answer) {
    // The whole conversation: post → their reply → the owner's answer.
    return conversationPreviewImage(
      { post: r.prompt, reply: r.body, answer: r.answer, username: r.username },
      r.promptCode ? "Reply to the post 👀" : "Send me one anonymously 👀",
      host,
    );
  }
  return linkPreviewImage(
    { kicker: r.prompt ? "Anonymous reply" : "Anonymous message", context: r.prompt, main: r.body, handle: `@${r.username}` },
    r.promptCode ? "Answer it too, anonymously 👀" : "Send me one anonymously 👀",
    host,
  );
}

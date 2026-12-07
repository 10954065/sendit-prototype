import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LogoMark } from "@/components/brand/logo";
import { ReportButton } from "@/components/moderation/report-button";
import { SnapchatSticker } from "@/components/seo/snapchat-sticker";
import { PublicHeader } from "@/components/shell/public-chrome";
import { Avatar } from "@/components/ui/avatar";
import { buttonClass } from "@/components/ui/button";
import { APP_NAME } from "@/lib/constants";
import { getViewer } from "@/server/auth/viewer";
import { safeThemeId } from "@/server/og/share-cards";
import { getPublicReply } from "@/server/services/reply-shares";

type Props = { params: Promise<{ code: string }>; searchParams: Promise<{ t?: string }> };

function quote(s: string, n: number): string {
  const t = s.trim().replace(/\s+/g, " ");
  return t.length > n ? `${t.slice(0, n - 1)}…` : t;
}

/** Link previews (WhatsApp, iMessage, X, Telegram) and the Snapchat sticker all read these. */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { code } = await params;
  const r = await getPublicReply(code);
  if (!r) return { title: "Not shared anymore", robots: { index: false } };
  const title = r.answer ? `@${r.username}: “${quote(r.answer, 70)}”` : `“${quote(r.body, 70)}”`;
  const description = r.answer
    ? `Answering an anonymous reply: “${quote(r.body, 70)}”${r.prompt ? ` on “${quote(r.prompt, 40)}”` : ""}. Reply too on ${APP_NAME}.`
    : r.prompt
      ? `An anonymous reply to @${r.username}: “${quote(r.prompt, 60)}”. Answer it too on ${APP_NAME}.`
      : `An anonymous message @${r.username} got on ${APP_NAME}. Send them one too.`;
  const image = { url: `/api/og/reply/${r.code}`, width: 1200, height: 630, alt: r.answer ? "A conversation on Lowkie" : "An anonymous reply on Lowkie" };
  return {
    title,
    description,
    robots: { index: false, follow: false },
    alternates: { canonical: `/r/${r.code}` },
    openGraph: { siteName: APP_NAME, type: "article", url: `/r/${r.code}`, title, description, images: [image] },
    twitter: { card: "summary_large_image", title, description, images: [image.url] },
  };
}

export default async function SharedReplyPage({ params, searchParams }: Props) {
  const [{ code }, { t }] = await Promise.all([params, searchParams]);
  const [reply, viewer] = await Promise.all([getPublicReply(code), getViewer()]);
  if (!reply) notFound();
  const isOwner = viewer?.user.id === reply.ownerId;
  const answerHref = reply.promptCode ? `/p/${reply.promptCode}?src=reply` : `/send/${reply.username}?src=reply`;

  return (
    <div className="flex min-h-dvh flex-col bg-[radial-gradient(circle_at_20%_0%,var(--color-coral-soft),transparent_45%),radial-gradient(circle_at_100%_30%,var(--color-lime-soft),transparent_40%)]">
      <SnapchatSticker kind="reply" id={reply.code} theme={safeThemeId(t)} />
      <PublicHeader signedIn={Boolean(viewer)} />
      <main className="mx-auto w-full max-w-lg flex-1 px-safe pb-safe pt-6">
        <article className="rounded-[2rem] border-2 border-ink bg-surface p-5 shadow-pop" data-testid="shared-reply">
          <header className="flex items-center gap-3">
            <Avatar src={reply.avatarUrl} name={reply.displayName} size={44} />
            <div className="min-w-0 flex-1">
              <Link href={`/u/${reply.username}`} className="block truncate font-bold hover:underline">{reply.displayName}</Link>
              <p className="truncate text-sm text-muted">@{reply.username} {reply.answer ? "answered an anonymous reply" : "got this anonymously"}</p>
            </div>
            <LogoMark size={30} />
          </header>
          {reply.prompt ? (
            <p className="mt-4 rounded-2xl bg-spotlight px-4 py-3 text-cream" data-testid="shared-reply-post">
              <span className="mb-0.5 block text-[11px] font-extrabold uppercase tracking-[0.14em] text-lime">@{reply.username}&apos;s post</span>
              <span className="block font-display text-xl font-extrabold leading-snug">{reply.prompt}</span>
            </p>
          ) : null}
          {reply.answer ? (
            <>
              <div className="mt-4 mr-8 rounded-[1.5rem] rounded-bl-md border-2 border-ink bg-surface-2 px-4 py-3">
                <p className="mb-1 text-[11px] font-extrabold uppercase tracking-[0.14em] text-muted">Anonymous {reply.prompt ? "reply" : "message"} 👀</p>
                <p className="whitespace-pre-wrap break-words font-display text-xl font-extrabold leading-snug" data-testid="shared-reply-body">{reply.body}</p>
              </div>
              <div className="ml-8 mt-3 rounded-[1.5rem] rounded-br-md border-2 border-ink bg-coral px-4 py-3 text-[#16121F]" data-testid="shared-reply-answer-body">
                <p className="mb-1 text-[11px] font-extrabold uppercase tracking-[0.14em]">@{reply.username} replied</p>
                <p className="whitespace-pre-wrap break-words font-display text-2xl font-extrabold leading-snug">{reply.answer}</p>
              </div>
            </>
          ) : (
            <>
              <p className="mt-4 whitespace-pre-wrap break-words font-display text-2xl font-extrabold leading-snug" data-testid="shared-reply-body">{reply.body}</p>
              <p className="mt-3 text-xs font-bold uppercase tracking-[0.14em] text-muted">Anonymous {reply.prompt ? "reply" : "message"} · {APP_NAME}</p>
            </>
          )}
        </article>

        {isOwner ? (
          <p className="mt-5 rounded-2xl bg-surface-2 p-4 text-center text-sm font-semibold">This is the link people see from your story. You can turn it off from the message in your inbox.</p>
        ) : (
          <div className="mt-5 space-y-3">
            <Link href={answerHref} className={buttonClass("primary", "lg", "w-full whitespace-normal text-center")} data-testid="shared-reply-answer">
              {reply.promptCode ? (reply.answer ? "Reply to the post, anonymously 👀" : "Answer it too, anonymously 👀") : `Send @${reply.username} an anonymous message 👀`}
            </Link>
            <Link href={`/register?ref=${reply.username}`} className={buttonClass("soft", "md", "w-full")}>Get your own Lowkie link</Link>
            <div className="flex justify-center"><ReportButton targetType="message" targetId={reply.messageId} label="Report this" /></div>
          </div>
        )}
      </main>
    </div>
  );
}

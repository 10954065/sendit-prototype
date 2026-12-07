import type { Metadata } from "next";
import { AnswerStudio } from "@/components/answer/answer-studio";
import { MessageActions } from "@/components/inbox/message-actions";
import { ReplyShareStudio } from "@/components/inbox/reply-share-studio";
import { SensitiveReveal } from "@/components/inbox/sensitive-reveal";
import { PageHeader } from "@/components/shell/page-header";
import { requirePageProfile } from "@/server/auth/viewer";
import { getAnswerForMessage } from "@/server/services/answers";
import { getInboxMessage, markRead } from "@/server/services/inbox";
import { getOwnPromptLink } from "@/server/services/prompts";
import { appUrl } from "@/server/env";
import { ApiError } from "@/server/errors";
import { notFound } from "next/navigation";
import { after } from "next/server";
import { log } from "@/server/log";
import { timeAgo } from "@/lib/utils";
import { expiryInfo } from "@/lib/expiry";
import { Hourglass, ShieldCheck } from "lucide-react";

export const metadata: Metadata = { title: "Message", robots: { index: false } };

export default async function MessagePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const viewer = await requirePageProfile(`/inbox/${id}`);
  // The answer only needs the ids, so look it up alongside the message instead of after it.
  const answerLookup = getAnswerForMessage(viewer.user.id, id);
  answerLookup.catch(() => undefined); // handled below; avoids an unhandled rejection if we 404 first
  const message = await getInboxMessage(viewer.user.id, id).catch((e: unknown) => {
    if (e instanceof ApiError && e.status === 404) notFound();
    throw e;
  });
  // Marking it read doesn't change this page, so do it after the response is on its way.
  if (!message.readAt) after(() => markRead(viewer.user.id, id).catch((e: unknown) => log.error("inbox.mark_read_failed", e)));
  const [answer, post] = await Promise.all([
    answerLookup,
    message.promptId ? getOwnPromptLink(viewer.user.id, message.promptId) : Promise.resolve(null),
  ]);
  const bubble = (
    <p data-testid="message-body" className="whitespace-pre-wrap break-words font-display text-2xl font-bold leading-snug sm:text-3xl">{message.body}</p>
  );
  return (
    <div className="space-y-6">
      <PageHeader title="Anonymous message" subtitle={timeAgo(message.createdAt)} back="/inbox" />
      <article className="relative rounded-[2rem] border-2 border-ink bg-coral p-6 text-[#16121F] shadow-pop motion-safe:animate-letter-open">
        <p className="mb-3 text-xs font-extrabold uppercase tracking-[0.16em]">From: someone lowkie 👀</p>
        {message.promptText ? <p className="mb-3 rounded-2xl bg-cream/70 px-3 py-2 text-sm font-bold" data-testid="message-post">Replying to your post: “{message.promptText}”</p> : null}
        {message.sensitive ? <SensitiveReveal>{bubble}</SensitiveReveal> : bubble}
      </article>
      <ExpiryBanner expiresAt={message.expiresAt} />
      <MessageActions id={message.id} pinned={Boolean(message.pinnedAt)} archived={Boolean(message.archivedAt)} />
      {message.sensitive ? null : (
        <ReplyShareStudio key={message.shareCode ?? "private"} messageId={message.id} reply={message.body} prompt={message.promptText} target={post?.active ? "prompt" : "link"} sharedCode={message.shareCode} appOrigin={appUrl()} />
      )}
      {viewer.profile.status === "suspended" ? (
        <p className="rounded-2xl bg-coral-soft p-4 text-sm font-semibold">Answering is paused while your account is suspended.</p>
      ) : (
        <AnswerStudio
          messageId={message.id}
          question={message.body}
          username={viewer.profile.username}
          canPublish={viewer.profile.showPublicAnswers}
          post={message.promptText}
          sharedCode={message.shareCode}
          appOrigin={appUrl()}
          existing={answer ? { id: answer.id, body: answer.body, theme: answer.theme, showCta: answer.showCta, visibility: answer.visibility, aiAssisted: answer.aiAssisted } : null}
        />
      )}
    </div>
  );
}

/** Every message disappears after 48 hours unless you reply; say so where it matters. */
function ExpiryBanner({ expiresAt }: { expiresAt: string | null }) {
  const expiry = expiryInfo(expiresAt);
  if (!expiry) {
    return (
      <p data-testid="message-expiry" data-kept="true" className="flex items-center gap-2 rounded-2xl bg-surface-2 px-4 py-3 text-sm font-semibold">
        <ShieldCheck className="size-5 shrink-0 text-success" aria-hidden="true" />
        Kept: you replied, so this message won&apos;t disappear.
      </p>
    );
  }
  return (
    <p
      role="status"
      data-testid="message-expiry"
      data-soon={expiry.soon ? "true" : "false"}
      className={
        expiry.soon
          ? "flex items-center gap-3 rounded-2xl border-2 border-[#C9222B] bg-coral-soft px-4 py-3 text-sm"
          : "flex items-center gap-3 rounded-2xl bg-surface-2 px-4 py-3 text-sm"
      }
    >
      <Hourglass className={expiry.soon ? "size-5 shrink-0 text-[#C9222B]" : "size-5 shrink-0"} aria-hidden="true" />
      <span>
        <strong className="font-extrabold">This message disappears {expiry.long}.</strong> Reply below to keep it.
      </span>
    </p>
  );
}

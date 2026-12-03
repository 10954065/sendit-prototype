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
import { timeAgo } from "@/lib/utils";

export const metadata: Metadata = { title: "Message", robots: { index: false } };

export default async function MessagePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const viewer = await requirePageProfile(`/inbox/${id}`);
  const message = await getInboxMessage(viewer.user.id, id).catch((e: unknown) => {
    if (e instanceof ApiError && e.status === 404) notFound();
    throw e;
  });
  if (!message.readAt) await markRead(viewer.user.id, id);
  const [answer, post] = await Promise.all([
    getAnswerForMessage(viewer.user.id, id),
    message.promptId ? getOwnPromptLink(viewer.user.id, message.promptId) : Promise.resolve(null),
  ]);
  // Sharing a reply sends new people to the same post while it is open, else to your send link.
  const shareLink = post?.active ? `${appUrl()}/p/${post.code}` : `${appUrl()}/send/${viewer.profile.username}`;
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
      <MessageActions id={message.id} pinned={Boolean(message.pinnedAt)} archived={Boolean(message.archivedAt)} />
      {message.sensitive ? null : (
        <ReplyShareStudio messageId={message.id} reply={message.body} prompt={message.promptText} link={shareLink} target={post?.active ? "prompt" : "link"} sharedCode={message.shareCode} appOrigin={appUrl()} />
      )}
      {viewer.profile.status === "suspended" ? (
        <p className="rounded-2xl bg-coral-soft p-4 text-sm font-semibold">Answering is paused while your account is suspended.</p>
      ) : (
        <AnswerStudio
          messageId={message.id}
          question={message.body}
          username={viewer.profile.username}
          canPublish={viewer.profile.showPublicAnswers}
          existing={answer ? { id: answer.id, body: answer.body, theme: answer.theme, showCta: answer.showCta, visibility: answer.visibility, aiAssisted: answer.aiAssisted } : null}
        />
      )}
    </div>
  );
}

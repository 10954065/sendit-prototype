import type { Metadata } from "next";
import { APP_NAME } from "@/lib/constants";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AnswerCard } from "@/components/answer/answer-card";
import { ReportButton } from "@/components/moderation/report-button";
import { JsonLd } from "@/components/seo/json-ld";
import { SnapchatSticker } from "@/components/seo/snapchat-sticker";
import { publicAppUrl } from "@/lib/utils";
import { buttonClass } from "@/components/ui/button";
import { getViewer } from "@/server/auth/viewer";
import { getPublicAnswer } from "@/server/services/answers";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const a = await getPublicAnswer(id, null);
  if (!a) return { title: "Answer not found", robots: { index: false } };
  const title = `@${a.author.username} answered an anonymous message`;
  const description = `“${a.question.slice(0, 90)}” Answer: ${a.body.slice(0, 120)}`;
  return {
    title,
    description,
    alternates: { canonical: `/answers/${a.id}` },
    openGraph: { siteName: APP_NAME, title, description, type: "article", url: `/answers/${a.id}`, publishedTime: a.publishedAt, authors: [`/u/${a.author.username}`] },
    twitter: { card: "summary_large_image", title, description },
  };
}

export default async function AnswerPage({ params }: Props) {
  const { id } = await params;
  const viewer = await getViewer();
  const answer = await getPublicAnswer(id, viewer?.user.id ?? null);
  if (!answer) notFound();
  const isOwner = viewer?.user.id === answer.author.userId;
  const base = publicAppUrl();
  return (
    <div className="mx-auto max-w-lg space-y-5 py-6">
      <SnapchatSticker kind="answer" id={answer.id} />
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "QAPage",
          url: `${base}/answers/${answer.id}`,
          mainEntity: {
            "@type": "Question",
            name: answer.question.slice(0, 110),
            text: answer.question,
            answerCount: 1,
            datePublished: answer.publishedAt,
            author: { "@type": "Person", name: "Anonymous" },
            acceptedAnswer: {
              "@type": "Answer",
              text: answer.body,
              datePublished: answer.publishedAt,
              url: `${base}/answers/${answer.id}`,
              author: { "@type": "Person", name: answer.author.displayName, url: `${base}/u/${answer.author.username}` },
            },
          },
        }}
      />
      <AnswerCard answer={answer} signedIn={Boolean(viewer?.profile)} large />
      {!isOwner ? (
        <div className="rounded-[2rem] border-2 border-ink bg-coral p-5 text-center text-[#16121F] shadow-pop">
          <p className="font-display text-2xl font-extrabold">Got something to say to @{answer.author.username}?</p>
          <Link href={`/send/${answer.author.username}?src=answer`} className={buttonClass("dark", "lg", "mt-4 w-full")}>Send an anonymous message</Link>
          <Link href={`/register?ref=${answer.author.username}`} className="mt-3 inline-block font-bold underline">Get your own link</Link>
        </div>
      ) : null}
      {!isOwner ? <div className="flex justify-center"><ReportButton targetType="answer" targetId={answer.id} /></div> : null}
    </div>
  );
}

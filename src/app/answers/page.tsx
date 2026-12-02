import type { Metadata } from "next";
import { APP_NAME } from "@/lib/constants";
import { AnswerFeed } from "@/components/answer/answer-feed";
import { PageHeader } from "@/components/shell/page-header";
import { getViewer } from "@/server/auth/viewer";
import { listPublicAnswers } from "@/server/services/answers";

export const metadata: Metadata = {
  title: "Discover anonymous questions & answers",
  description: "The best anonymous questions and the answers people posted loud.",
  alternates: { canonical: "/answers" },
  openGraph: { siteName: APP_NAME, title: "Discover on Lowkie", description: "The best anonymous questions and the answers people posted loud.", url: "/answers" },
};

export default async function DiscoverPage() {
  const viewer = await getViewer();
  const initial = await listPublicAnswers({ viewerId: viewer?.user.id ?? null });
  return (
    <>
      <PageHeader title="Discover" subtitle="Anonymous questions, answered out loud." />
      <AnswerFeed initial={initial} signedIn={Boolean(viewer?.profile)} emptyTitle="No public answers yet" emptyBody="When people make their answers public, they'll show up here." />
    </>
  );
}

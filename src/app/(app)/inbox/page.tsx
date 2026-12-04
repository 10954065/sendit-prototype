import type { Metadata } from "next";
import { InboxList } from "@/components/inbox/inbox-list";
import { PageHeader } from "@/components/shell/page-header";
import { requirePageProfile } from "@/server/auth/viewer";
import { listInbox } from "@/server/services/inbox";
import { listPrompts } from "@/server/services/prompts";

export const metadata: Metadata = { title: "Inbox" };

export default async function InboxPage({ searchParams }: { searchParams: Promise<{ post?: string }> }) {
  const viewer = await requirePageProfile("/inbox");
  const { post } = await searchParams;
  // Load posts and messages together. A ?post= filter is only honoured if it's one of your
  // posts; otherwise fall back to the unfiltered list (rare, so a second query is fine).
  const wanted = post && /^[0-9a-f-]{36}$/i.test(post) ? post : undefined;
  const [posts, firstTry] = await Promise.all([
    listPrompts(viewer.user.id),
    listInbox(viewer.user.id, { filter: "all", prompt: wanted }),
  ]);
  const initialPost = wanted && posts.some((p) => p.id === wanted) ? wanted : "";
  const initial = wanted && !initialPost ? await listInbox(viewer.user.id, { filter: "all" }) : firstTry;
  return (
    <>
      <PageHeader title="Inbox" subtitle="Only you can see these. Senders stay anonymous." />
      <InboxList initial={initial} posts={posts.map((p) => ({ id: p.id, text: p.text }))} initialPost={initialPost} />
    </>
  );
}

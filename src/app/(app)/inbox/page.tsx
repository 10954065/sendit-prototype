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
  const posts = await listPrompts(viewer.user.id);
  const initialPost = post && posts.some((p) => p.id === post) ? post : "";
  const initial = await listInbox(viewer.user.id, { filter: "all", prompt: initialPost || undefined });
  return (
    <>
      <PageHeader title="Inbox" subtitle="Only you can see these. Senders stay anonymous." />
      <InboxList initial={initial} posts={posts.map((p) => ({ id: p.id, text: p.text }))} initialPost={initialPost} />
    </>
  );
}

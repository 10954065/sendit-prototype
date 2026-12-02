import type { Metadata } from "next";
import Link from "next/link";
import { EmptyAnswersArt, EmptyState } from "@/components/brand/illustrations";
import { PostActions } from "@/components/posts/post-actions";
import { PageHeader } from "@/components/shell/page-header";
import { buttonClass } from "@/components/ui/button";
import { requirePageProfile } from "@/server/auth/viewer";
import { listPrompts } from "@/server/services/prompts";
import { getStoryTheme } from "@/lib/story-card/themes";
import { timeAgo } from "@/lib/utils";

export const metadata: Metadata = { title: "My posts" };

export default async function PostsPage() {
  const viewer = await requirePageProfile("/posts");
  const posts = await listPrompts(viewer.user.id);
  return (
    <>
      <PageHeader title="My posts" subtitle="Each post has its own link. Replies stay anonymous." back="/me" actions={<Link href="/home#post" className={buttonClass("primary", "sm")}>New post</Link>} />
      {posts.length === 0 ? (
        <EmptyState art={<EmptyAnswersArt />} title="No posts yet" body="Post something like “confession time 🤫” and share the link. Replies come back anonymously.">
          <Link href="/home#post" className={buttonClass("primary", "lg")}>Create a post</Link>
        </EmptyState>
      ) : (
        <ul className="space-y-3" data-testid="posts-list">
          {posts.map((p) => (
            <li key={p.id} className="overflow-hidden rounded-[1.75rem] border-2 border-ink bg-surface shadow-pop">
              <div className="flex items-center gap-3 p-4" style={{ background: getStoryTheme(p.theme).swatch }}>
                {p.photoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element -- served from our own API with cache headers
                  <img src={p.photoUrl} alt="" className="size-16 shrink-0 rounded-xl border-[3px] border-cream object-cover shadow-pop" style={{ rotate: `${getStoryTheme(p.theme).photo.tilt}deg` }} data-testid="post-thumb" />
                ) : null}
                <p className="min-w-0 flex-1 rounded-2xl bg-cream px-4 py-3 font-display text-lg font-extrabold text-[#16121F]">{p.text}</p>
              </div>
              <div className="space-y-3 p-4">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                  <Link href={`/inbox?post=${p.id}`} className="font-extrabold underline-offset-2 hover:underline" data-testid="post-replies">
                    {p.replies} {p.replies === 1 ? "reply" : "replies"}
                  </Link>
                  {p.unread ? <span className="rounded-full bg-coral px-2 py-0.5 text-xs font-extrabold text-[#16121F]">{p.unread} new</span> : null}
                  <span className="text-muted">· {timeAgo(p.createdAt)}</span>
                  {!p.active ? <span className="rounded-full bg-surface-2 px-2 py-0.5 text-xs font-bold">Closed</span> : null}
                </div>
                <PostActions id={p.id} code={p.code} text={p.text} active={p.active} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight, Eye, MessageCircleHeart, Sparkles } from "lucide-react";
import { PostStudio } from "@/components/posts/post-studio";
import { Avatar } from "@/components/ui/avatar";
import { InstallCard } from "@/components/pwa/install-card";
import { LinkCard } from "@/components/share/link-card";
import { requirePageProfile } from "@/server/auth/viewer";
import { listInbox } from "@/server/services/inbox";
import { avatarUrlFor, getActiveLink, profileStats } from "@/server/services/profiles";
import { timeAgo } from "@/lib/utils";

export const metadata: Metadata = { title: "Home" };

export default async function HomePage({ searchParams }: { searchParams: Promise<{ share?: string }> }) {
  const viewer = await requirePageProfile("/home");
  const { profile } = viewer;
  const [link, stats, inbox, sp] = await Promise.all([
    getActiveLink(profile.userId),
    profileStats(profile.userId),
    listInbox(profile.userId, { filter: "unread" }),
    searchParams,
  ]);
  const unread = inbox.items.slice(0, 3);
  return (
    <div className="space-y-5 pt-4 lg:pt-8">
      <header className="flex items-center gap-3">
        <Avatar src={avatarUrlFor(profile)} name={profile.displayName} size={48} />
        <div className="min-w-0">
          <p className="text-sm text-muted">Hey {profile.displayName.split(" ")[0]} 👋</p>
          <h1 className="truncate text-2xl font-extrabold">@{profile.username}</h1>
        </div>
      </header>

      {!profile.acceptingMessages ? (
        <p className="rounded-2xl border-2 border-ink bg-[#FFD23F] p-3 text-sm font-semibold text-[#16121F]">
          Your link is paused, so nobody can send you messages. <Link href="/settings" className="underline">Turn it back on</Link>
        </p>
      ) : null}

      <LinkCard username={profile.username} shortCode={link?.code ?? null} prompt={profile.prompt} autoOpenShare={sp.share === "1"} />

      <PostStudio username={profile.username} />

      <InstallCard />

      <dl className="grid grid-cols-3 gap-2">
        {[
          { label: "Link visits (7d)", value: stats.visits7d, icon: Eye },
          { label: "Messages", value: stats.messagesTotal, icon: MessageCircleHeart },
          { label: "Public answers", value: stats.answersPublic, icon: Sparkles },
        ].map(({ label, value, icon: Icon }) => (
          <div key={label} className="flex flex-col rounded-3xl border-2 border-line bg-surface p-3">
            <Icon className="size-4 text-muted" aria-hidden="true" />
            <dd className="mt-1 font-display text-2xl font-extrabold tabular-nums">{value}</dd>
            <dt className="order-last text-xs font-semibold leading-tight text-muted">{label}</dt>
          </div>
        ))}
      </dl>

      <section aria-labelledby="new-title" className="rounded-[2rem] border-2 border-ink bg-surface p-5 shadow-pop">
        <div className="flex items-center justify-between">
          <h2 id="new-title" className="font-display text-xl font-extrabold">New for you</h2>
          <Link href="/inbox" className="inline-flex min-h-10 items-center text-sm font-bold underline-offset-2 hover:underline">Inbox <ChevronRight className="size-4" /></Link>
        </div>
        {unread.length === 0 ? (
          <p className="mt-2 text-sm text-muted">No unread messages yet. Share your link to get the first one 👀</p>
        ) : (
          <ul className="mt-3 space-y-2">
            {unread.map((m) => (
              <li key={m.id}>
                <Link href={`/inbox/${m.id}`} className="flex items-center gap-3 rounded-2xl bg-surface-2 p-3 hover:bg-surface-3">
                  <span className="size-2.5 shrink-0 rounded-full bg-coral" aria-label="Unread" />
                  <span className="min-w-0 flex-1 truncate font-semibold">{m.sensitive ? "Possibly sensitive message" : m.body}</span>
                  <span className="shrink-0 text-xs text-muted">{timeAgo(m.createdAt)}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

    </div>
  );
}

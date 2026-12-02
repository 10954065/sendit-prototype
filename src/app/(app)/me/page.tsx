import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight, Eye, Globe, Lock, Megaphone, Settings, Shield } from "lucide-react";
import { buttonClass } from "@/components/ui/button";
import { AvatarUploader } from "@/components/settings/avatar-uploader";
import { LinkCard } from "@/components/share/link-card";
import { requirePageProfile } from "@/server/auth/viewer";
import { listOwnAnswers } from "@/server/services/answers";
import { avatarUrlFor, getActiveLink } from "@/server/services/profiles";
import { timeAgo } from "@/lib/utils";

export const metadata: Metadata = { title: "Me" };

export default async function MePage() {
  const viewer = await requirePageProfile("/me");
  const { profile } = viewer;
  const [link, answers] = await Promise.all([getActiveLink(profile.userId), listOwnAnswers(profile.userId)]);
  return (
    <div className="space-y-6 pt-6 lg:pt-8">
      <header className="flex items-center gap-4">
        <AvatarUploader variant="compact" initialUrl={avatarUrlFor(profile)} name={profile.displayName} size={72} />
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-extrabold">{profile.displayName}</h1>
          <p className="font-semibold text-muted">@{profile.username}</p>
        </div>
        <Link href="/settings" aria-label="Settings" className="inline-flex size-11 items-center justify-center rounded-full border-2 border-line hover:border-ink/40"><Settings className="size-5" /></Link>
      </header>
      {profile.bio ? <p className="whitespace-pre-wrap">{profile.bio}</p> : null}
      <div className="grid grid-cols-2 gap-2">
        <Link href={`/u/${profile.username}`} className={buttonClass("outline", "md", "w-full")}><Eye className="size-4" /> View profile</Link>
        <Link href="/settings" className={buttonClass("soft", "md", "w-full")}>Edit profile</Link>
      </div>
      <LinkCard username={profile.username} shortCode={link?.code ?? null} prompt={profile.prompt} allowRegenerate />
      <Link href="/posts" className="flex items-center gap-3 rounded-[1.5rem] border-2 border-ink bg-surface p-4 font-bold shadow-pop" data-testid="me-posts">
        <Megaphone className="size-5" aria-hidden="true" /> <span className="flex-1">My posts & their replies</span> <ChevronRight className="size-5" />
      </Link>
      {viewer.role ? (
        <Link href="/admin" className="flex items-center gap-3 rounded-[1.5rem] border-2 border-ink bg-ink p-4 font-bold text-bg">
          <Shield className="size-5" /> <span className="flex-1">Admin dashboard</span> <ChevronRight className="size-5" />
        </Link>
      ) : null}
      <section aria-labelledby="my-answers">
        <h2 id="my-answers" className="mb-3 font-display text-xl font-extrabold">My answers</h2>
        {answers.length === 0 ? (
          <p className="rounded-[1.5rem] bg-surface-2 p-4 text-sm text-muted">Answer a message from your inbox to create your first story card.</p>
        ) : (
          <ul className="space-y-2">
            {answers.map((a) => (
              <li key={a.id}>
                <Link href={`/inbox/${a.messageId}#answer`} className="flex items-center gap-3 rounded-[1.5rem] border-2 border-line bg-surface p-3 hover:border-ink/40">
                  {a.visibility === "public" ? <Globe className="size-5 shrink-0 text-success" aria-label="Public" /> : <Lock className="size-5 shrink-0 text-muted" aria-label="Private" />}
                  <span className="min-w-0 flex-1">
                    <span className="line-clamp-1 text-sm text-muted">{a.questionSnapshot}</span>
                    <span className="line-clamp-1 font-bold">{a.body}</span>
                  </span>
                  <span className="shrink-0 text-xs text-muted">{a.status === "removed" ? "Removed" : timeAgo(a.createdAt)}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

import type { Metadata } from "next";
import { APP_NAME } from "@/lib/constants";
import { headers } from "next/headers";
import Link from "next/link";
import { notFound } from "next/navigation";
import { after } from "next/server";
import { LogoMark } from "@/components/brand/logo";
import { ReportButton } from "@/components/moderation/report-button";
import { SnapchatSticker } from "@/components/seo/snapchat-sticker";
import { PostPhotoFrame } from "@/components/posts/post-photo-frame";
import { SendForm } from "@/components/send/send-form";
import { PublicHeader } from "@/components/shell/public-chrome";
import { Avatar } from "@/components/ui/avatar";
import { ipFromHeaders } from "@/server/api";
import { getViewer } from "@/server/auth/viewer";
import { issueComposeToken } from "@/server/crypto";
import { log } from "@/server/log";
import { avatarUrlFor, findActiveProfileByUsername, recordProfileVisit, sanitizeSource } from "@/server/services/profiles";
import { promptPhotoUrl } from "@/server/services/post-photos";
import { findOpenPromptByCode } from "@/server/services/prompts";
import { getSettings } from "@/server/services/settings";

type Props = { params: Promise<{ username: string }>; searchParams: Promise<{ src?: string; ref?: string; p?: string }> };

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const [{ username }, sp] = await Promise.all([params, searchParams]);
  const p = await findActiveProfileByUsername(username);
  if (!p) return { title: "Not found", robots: { index: false } };
  const post = sp.p ? await findOpenPromptByCode(sp.p.toLowerCase()) : null;
  if (post && post.userId === p.userId) {
    const description = `Reply anonymously to @${p.username} on Lowkie. They will never know it was you.`;
    const image = { url: `/api/og/prompt/${post.code}`, width: 1200, height: 630 };
    return { title: post.text, description, robots: { index: false }, openGraph: { siteName: APP_NAME, type: "website", title: post.text, description, images: [image] }, twitter: { card: "summary_large_image", title: post.text, description, images: [image.url] } };
  }
  const title = `Send @${p.username} an anonymous message 👀`;
  const description = `“${p.prompt}” · ${p.displayName} will never know it was you.`;
  const image = { url: `/u/${p.username}/opengraph-image`, width: 1200, height: 630, alt: `${p.displayName} on Lowkie: ${p.prompt}` };
  return {
    alternates: { canonical: `/send/${p.username}` },
    robots: { index: false, follow: true },
    title,
    description,
    openGraph: { siteName: APP_NAME, type: "website", title, description, images: [image] },
    twitter: { card: "summary_large_image", title, description, images: [image.url] },
  };
}

export default async function SendPage({ params, searchParams }: Props) {
  const [{ username }, sp] = await Promise.all([params, searchParams]);
  const profile = await findActiveProfileByUsername(username);
  if (!profile) notFound();
  const [viewer, settings, h] = await Promise.all([getViewer(), getSettings(), headers()]);
  const source = sanitizeSource(sp.src ?? sp.ref);
  const post = sp.p ? await findOpenPromptByCode(sp.p.toLowerCase()) : null;
  const activePost = post && post.userId === profile.userId ? post : null;
  const postClosed = Boolean(sp.p) && !activePost;
  const postPhoto = activePost ? promptPhotoUrl(activePost) : null;
  const ip = ipFromHeaders(h);
  const ua = h.get("user-agent") ?? "";
  after(() => recordProfileVisit({ profileUserId: profile.userId, page: "send", ip, userAgent: ua, source }).catch((e: unknown) => log.error("visit.record_failed", e)));

  const isSelf = viewer?.user.id === profile.userId;
  const registered = Boolean(viewer?.profile?.onboardedAt) && !isSelf;
  const closed = !profile.acceptingMessages || settings.maintenanceMode || (!registered && !settings.guestMessagesEnabled);

  return (
    <div className="flex min-h-dvh flex-col bg-[radial-gradient(circle_at_20%_0%,var(--color-coral-soft),transparent_45%),radial-gradient(circle_at_100%_30%,var(--color-lime-soft),transparent_40%)]">
      {activePost ? <SnapchatSticker kind="post" id={activePost.code} /> : <SnapchatSticker kind="profile" id={profile.username} />}
      <PublicHeader signedIn={Boolean(viewer)} />
      <main className="mx-auto w-full max-w-lg flex-1 px-safe pb-safe pt-6">
        {postPhoto && activePost ? (
          <div className="mb-5">
            <PostPhotoFrame src={postPhoto} themeId={activePost.theme} alt={`Photo posted by @${profile.username}`} />
          </div>
        ) : null}
        <div className="mb-5 flex flex-col items-center text-center">
          <Avatar src={avatarUrlFor(profile)} name={profile.displayName} size={84} className="shadow-pop" />
          {activePost ? <p className="mt-3 text-xs font-extrabold uppercase tracking-[0.16em] text-coral-strong">@{profile.username} asks</p> : null}
          <h1 className={activePost ? "mt-1 text-balance text-3xl font-extrabold" : "mt-3 text-balance text-3xl font-extrabold"} data-testid="send-headline">{activePost?.text ?? profile.prompt}</h1>
          {postClosed ? <p className="mt-2 rounded-full bg-surface-2 px-3 py-1 text-xs font-bold">That post is closed, but you can still send a message.</p> : null}
          <p className="mt-1 font-semibold text-muted">
            <Link href={`/u/${profile.username}`} className="hover:underline">@{profile.username}</Link> · {profile.displayName}
          </p>
        </div>
        {isSelf ? (
          <div className="rounded-[2rem] border-2 border-ink bg-surface p-6 text-center shadow-pop">
            <LogoMark size={56} className="mx-auto" />
            <p className="mt-3 font-bold">This is your own send page.</p>
            <p className="mt-1 text-sm text-muted">Share this link. Messages from friends will land in your inbox.</p>
            <Link href="/home" className="mt-4 inline-block font-bold underline">Back to home</Link>
          </div>
        ) : closed ? (
          <div className="rounded-[2rem] border-2 border-ink bg-surface p-6 text-center shadow-pop" role="status">
            <p className="font-display text-xl font-extrabold">{settings.maintenanceMode ? "We'll be right back" : "Not accepting messages right now"}</p>
            <p className="mt-1 text-sm text-muted">{settings.maintenanceMode ? settings.maintenanceMessage : `${profile.displayName} has paused their inbox. Check back later.`}</p>
          </div>
        ) : (
          <SendForm username={profile.username} displayName={profile.displayName} composeToken={issueComposeToken(profile.userId)} registered={registered} source={source} promptCode={activePost?.code ?? null} />
        )}
        {activePost && !isSelf ? <div className="mt-4 flex justify-center"><ReportButton targetType="prompt" targetId={activePost.id} label="Report this post" /></div> : null}
        <p className="mt-8 text-center text-sm text-muted">
          Want your own? <Link href={`/register?ref=${profile.username}`} className="font-bold text-ink underline">Get your Lowkie link</Link>
        </p>
      </main>
    </div>
  );
}

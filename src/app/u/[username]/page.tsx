import type { Metadata } from "next";
import { APP_NAME } from "@/lib/constants";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AnswerFeed } from "@/components/answer/answer-feed";
import { ReportButton } from "@/components/moderation/report-button";
import { JsonLd } from "@/components/seo/json-ld";
import { SnapchatSticker } from "@/components/seo/snapchat-sticker";
import { ShareProfileButton } from "@/components/share/share-profile-button";
import { publicAppUrl } from "@/lib/utils";
import { Avatar } from "@/components/ui/avatar";
import { buttonClass } from "@/components/ui/button";
import { getViewer } from "@/server/auth/viewer";
import { listPublicAnswers } from "@/server/services/answers";
import { avatarUrlFor, findActiveProfileByUsername } from "@/server/services/profiles";

type Props = { params: Promise<{ username: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { username } = await params;
  const p = await findActiveProfileByUsername(username);
  if (!p) return { title: "Profile not found", robots: { index: false } };
  return {
    title: `${p.displayName} (@${p.username})`,
    description: p.bio || p.prompt,
    alternates: { canonical: `/u/${p.username}` },
    openGraph: { siteName: APP_NAME, title: `${p.displayName} on Lowkie`, description: p.prompt, type: "profile", url: `/u/${p.username}`, username: p.username },
    twitter: { card: "summary_large_image", title: `${p.displayName} on Lowkie`, description: p.prompt },
  };
}

export default async function ProfilePage({ params }: Props) {
  const { username } = await params;
  const profile = await findActiveProfileByUsername(username);
  if (!profile) notFound();
  const viewer = await getViewer();
  const isSelf = viewer?.user.id === profile.userId;
  const answers = profile.showPublicAnswers ? await listPublicAnswers({ userId: profile.userId, viewerId: viewer?.user.id ?? null }) : { items: [], nextCursor: null };
  const base = publicAppUrl();
  return (
    <div className="space-y-6 py-6">
      <SnapchatSticker kind="profile" id={profile.username} />
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "ProfilePage",
          url: `${base}/u/${profile.username}`,
          mainEntity: {
            "@type": "Person",
            name: profile.displayName,
            alternateName: `@${profile.username}`,
            description: profile.bio || profile.prompt,
            url: `${base}/u/${profile.username}`,
            ...(avatarUrlFor(profile) ? { image: `${base}${avatarUrlFor(profile)}` } : {}),
          },
        }}
      />
      <header className="flex flex-col items-center text-center">
        <Avatar src={avatarUrlFor(profile)} name={profile.displayName} size={104} className="shadow-pop" />
        <h1 className="mt-3 text-3xl font-extrabold">{profile.displayName}</h1>
        <p className="font-semibold text-muted">@{profile.username}</p>
        {profile.bio ? <p className="mt-2 max-w-md whitespace-pre-wrap text-pretty">{profile.bio}</p> : null}
        <div className="mt-5 flex w-full max-w-sm flex-col gap-2">
          {isSelf ? (
            <Link href="/settings" className={buttonClass("dark", "lg", "w-full")}>Edit profile</Link>
          ) : profile.acceptingMessages ? (
            <Link href={`/send/${profile.username}?src=profile`} className={buttonClass("primary", "lg", "w-full")} data-testid="profile-send">Send anonymous message</Link>
          ) : (
            <p className="rounded-2xl bg-surface-2 p-3 text-sm font-semibold">{profile.displayName} isn&apos;t accepting messages right now.</p>
          )}
          <ShareProfileButton username={profile.username} displayName={profile.displayName} />
        </div>
      </header>
      <section aria-labelledby="answers-title">
        <h2 id="answers-title" className="mb-3 font-display text-xl font-extrabold">Answers</h2>
        <AnswerFeed
          initial={answers}
          username={profile.username}
          signedIn={Boolean(viewer?.profile)}
          emptyTitle={profile.showPublicAnswers ? "No public answers yet" : "Answers are private"}
          emptyBody={profile.showPublicAnswers ? `Send ${profile.displayName} a question and maybe it'll be the first.` : `${profile.displayName} keeps their answers for their stories.`}
        />
      </section>
      {!isSelf && viewer ? <div className="flex justify-center"><ReportButton targetType="profile" targetId={profile.userId} label="Report profile" /></div> : null}
    </div>
  );
}

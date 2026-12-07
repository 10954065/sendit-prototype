import type { Metadata } from "next";
import { CreatorCredit } from "@/components/brand/creator-credit";
import { cookies } from "next/headers";
import Link from "next/link";
import { ChevronRight, KeyRound, ShieldCheck } from "lucide-react";
import { AvatarUploader } from "@/components/settings/avatar-uploader";
import { InstallRow, NotificationPrefs, SignOutButton, ThemePicker } from "@/components/settings/preferences";
import { ProfileForm } from "@/components/settings/profile-form";
import { PageHeader } from "@/components/shell/page-header";
import { requirePageProfile } from "@/server/auth/viewer";
import { getNotificationPrefs } from "@/server/services/notifications";
import { avatarUrlFor } from "@/server/services/profiles";

export const metadata: Metadata = { title: "Settings" };

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-3">
      <h2 className="font-display text-xl font-extrabold">{title}</h2>
      {children}
    </section>
  );
}

export default async function SettingsPage() {
  const viewer = await requirePageProfile("/settings");
  const { profile } = viewer;
  const [prefs, jar] = await Promise.all([getNotificationPrefs(profile.userId), cookies()]);
  const theme = (jar.get("lowkie-theme")?.value as "light" | "dark" | undefined) ?? "system";
  return (
    <div className="space-y-8 pb-6">
      <PageHeader title="Settings" back="/me" />
      <Section title="Profile">
        <AvatarUploader initialUrl={avatarUrlFor(profile)} name={profile.displayName} />
        <ProfileForm initial={{ username: profile.username, displayName: profile.displayName, bio: profile.bio, prompt: profile.prompt, acceptingMessages: profile.acceptingMessages, showPublicAnswers: profile.showPublicAnswers }} />
      </Section>
      <Section title="Notifications">
        <NotificationPrefs initial={{ newMessage: prefs.newMessage, answerReactions: prefs.answerReactions, productUpdates: prefs.productUpdates }} />
      </Section>
      <Section title="App">
        <InstallRow />
        <ThemePicker current={theme} />
      </Section>
      <Section title="Privacy & account">
        <nav className="divide-y-2 divide-line overflow-hidden rounded-[1.5rem] border-2 border-line bg-surface">
          <Link href="/settings/privacy" className="flex min-h-14 items-center gap-3 px-4 font-semibold hover:bg-surface-2"><ShieldCheck className="size-5" /> <span className="flex-1">Privacy & safety</span><ChevronRight className="size-5" /></Link>
          <Link href="/settings/account" className="flex min-h-14 items-center gap-3 px-4 font-semibold hover:bg-surface-2"><KeyRound className="size-5" /> <span className="flex-1">Account, password & data</span><ChevronRight className="size-5" /></Link>
        </nav>
      </Section>
      <SignOutButton />
      <CreatorCredit className="pt-2" />
    </div>
  );
}

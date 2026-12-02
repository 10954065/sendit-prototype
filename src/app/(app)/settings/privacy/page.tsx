import type { Metadata } from "next";
import Link from "next/link";
import { ClearBlocks } from "@/components/settings/privacy-tools";
import { PageHeader } from "@/components/shell/page-header";
import { requirePageProfile } from "@/server/auth/viewer";
import { countBlocks } from "@/server/services/inbox";

export const metadata: Metadata = { title: "Privacy & safety" };

export default async function PrivacySettingsPage() {
  const viewer = await requirePageProfile("/settings/privacy");
  const blocks = await countBlocks(viewer.user.id);
  return (
    <div className="space-y-6 pb-6">
      <PageHeader title="Privacy & safety" back="/settings" />
      <section className="space-y-3 rounded-[1.5rem] border-2 border-line bg-surface p-5">
        <h2 className="font-display text-lg font-extrabold">How anonymity works</h2>
        <ul className="ml-5 list-disc space-y-2 text-[15px]">
          <li>People who message you are anonymous to you. You never see their name, account, email, phone, IP address, device or location.</li>
          <li>When <em>you</em> message someone, they never see who you are either. Signed-in senders choose <strong>Anonymous Forever</strong> (default) or <strong>Reveal-Eligible</strong>.</li>
          <li>There is no identity-reveal feature in this version. Nobody can pay to unmask anyone.</li>
          <li>Lowkie keeps limited technical data (a scrambled, non-reversible network fingerprint) for up to 90 days to stop spam and abuse, and may act on valid legal requests. Read the <Link href="/privacy" className="font-bold underline">Privacy Policy</Link>.</li>
        </ul>
      </section>
      <section className="space-y-3 rounded-[1.5rem] border-2 border-line bg-surface p-5">
        <h2 className="font-display text-lg font-extrabold">Blocked senders</h2>
        <ClearBlocks count={blocks} />
      </section>
      <section className="space-y-2 rounded-[1.5rem] border-2 border-line bg-surface p-5">
        <h2 className="font-display text-lg font-extrabold">Feeling unsafe?</h2>
        <p className="text-[15px]">Report and block any message from the inbox. Pause your link anytime from Settings. If you&apos;re in danger, contact local emergency services (Ghana: 112 or 191).</p>
        <Link href="/help" className="inline-block font-bold underline">Help & safety resources</Link>
      </section>
    </div>
  );
}

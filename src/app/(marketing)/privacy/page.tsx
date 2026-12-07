import type { Metadata } from "next";
import { Prose } from "@/components/marketing/prose";

export const metadata: Metadata = { title: "Privacy Policy", alternates: { canonical: "/privacy" } };

export default function PrivacyPage() {
  return (
    <Prose title="Privacy Policy" updated="2 December 2026">
      <p>Lowkie lets people send anonymous messages. Protecting both senders and recipients is the core of the product. This policy explains what we collect, why, and your rights, including under Ghana&apos;s Data Protection Act, 2012 (Act 843) and, where it applies, the EU/UK GDPR.</p>
      <h2>What we collect</h2>
      <ul>
        <li><strong>Account data:</strong> name, email, hashed password, username, display name, bio, optional profile photo (re-encoded, with location metadata removed).</li>
        <li><strong>Content:</strong> messages you receive, answers you write, reports and appeals you submit.</li>
        <li><strong>Sender records (private):</strong> for each message, whether the sender was a guest or signed in, the sender&apos;s account (if signed in), their anonymity choice, and a one-way keyed hash of their network address. This is stored separately from your inbox and is never shown to recipients.</li>
        <li><strong>Usage data:</strong> counts of link visits and shares using a daily-rotating hash that can&apos;t identify you across days, and the channel used (e.g. “WhatsApp”). We do not use advertising trackers.</li>
        <li><strong>Security data:</strong> session records (device type and IP) to keep your account secure.</li>
      </ul>
      <h2>What recipients can see</h2>
      <p>Only the message text and when it was sent. Never the sender&apos;s name, username, email, phone number, IP address, device or location.</p>
      <h2>Anonymity and its limits</h2>
      <p>Anonymity protects you from other users, not from the law or our safety processes. In cases of credible threats to life, child safety, or valid legal requests, a small number of authorised staff can look up which account sent a message. Every such access requires a written justification and is permanently audit-logged. We never sell identities and there is no paid reveal feature.</p>
      <h2>Reveal-Eligible consent</h2>
      <p>Signed-in senders choose <strong>Anonymous Forever</strong> (default) or <strong>Reveal-Eligible</strong>. No reveal feature exists today. If one is ever introduced, only the public display name and username the sender explicitly consented to share could be disclosed, and senders will be able to withdraw consent before launch. Guest and Anonymous Forever messages can never become revealable.</p>
      <h2>AI processing</h2>
      <p>We use Groq to generate question ideas and reply suggestions, and to help flag harmful messages. We send only the text needed for the task. We never send names, usernames, emails or identifiers. AI flags never automatically suspend or ban anyone.</p>
      <h2>Retention</h2>
      <ul>
        <li>Network hashes on sender records: deleted after 90 days.</li>
        <li>Messages you receive: disappear 48 hours after they arrive, unless you reply (a message you reply to stays with your reply). Messages under a safety review are kept until the review ends.</li>
        <li>Messages you delete: permanently removed after 30 days.</li>
        <li>AI usage logs: 180 days. Read notifications: 180 days.</li>
        <li>Account data: until you delete your account.</li>
      </ul>
      <h2>Your rights</h2>
      <p>You can access and download your data (Settings → Account → Download my data), correct your profile, pause your link, and permanently delete your account at any time. You may also contact the Data Protection Commission of Ghana or your local supervisory authority.</p>
      <h2>Children</h2>
      <p>Lowkie is for people aged 13 and over. If you believe a child under 13 is using Lowkie, please report the profile.</p>
      <h2>Questions about your data</h2>
      <p>Everything you can do with your data is in the app: download it or delete your account in Settings → Account, and use the Report button on any message, reply or profile.</p>
    </Prose>
  );
}

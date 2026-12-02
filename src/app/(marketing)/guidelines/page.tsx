import type { Metadata } from "next";
import { Prose } from "@/components/marketing/prose";

export const metadata: Metadata = { title: "Community Guidelines", alternates: { canonical: "/guidelines" } };

export default function GuidelinesPage() {
  return (
    <Prose title="Community Guidelines" updated="2 December 2026">
      <p>Anonymity makes honesty easier, and cruelty easier too. Lowkie works when people use it to be kind, curious and real. Here&apos;s the deal:</p>
      <h2>✅ Do</h2>
      <ul>
        <li>Send compliments, honest questions, confessions and good-natured jokes.</li>
        <li>Respect “no”. If someone pauses their link or blocks you, move on.</li>
        <li>Report anything that feels unsafe.</li>
      </ul>
      <h2>🚫 Don&apos;t</h2>
      <ul>
        <li><strong>Harass or bully.</strong> No insults about appearance, identity, disability, religion or ethnicity. No pile-ons.</li>
        <li><strong>Threaten.</strong> Any threat of violence is removed and may be reported to authorities.</li>
        <li><strong>Encourage self-harm.</strong> Ever.</li>
        <li><strong>Sexual content.</strong> No sexual messages, requests for nudes, or anything sexual involving minors (we report child exploitation to the relevant authorities).</li>
        <li><strong>Doxx.</strong> Don&apos;t share anyone&apos;s private info: phone numbers, addresses, school schedules, passwords.</li>
        <li><strong>Unmask.</strong> Don&apos;t try to identify anonymous senders or pressure people to reveal themselves.</li>
        <li><strong>Spam or scam.</strong> No ads, links farming, crypto schemes or impersonation.</li>
      </ul>
      <h2>What happens when rules are broken</h2>
      <p>Automated tools flag potentially harmful content; people make the decisions. Outcomes range from content removal to warnings, suspension and permanent bans. Every account action can be appealed from Settings → Account.</p>
    </Prose>
  );
}

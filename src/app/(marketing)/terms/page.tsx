import type { Metadata } from "next";
import Link from "next/link";
import { Prose } from "@/components/marketing/prose";

export const metadata: Metadata = { title: "Terms of Service", alternates: { canonical: "/terms" } };

export default function TermsPage() {
  return (
    <Prose title="Terms of Service" updated="2 December 2026">
      <p>By using Lowkie you agree to these terms. If you don&apos;t agree, please don&apos;t use the service.</p>
      <h2>Eligibility</h2>
      <p>You must be at least 13 years old. If you are under the age of majority where you live, you confirm a parent or guardian is aware of your use.</p>
      <h2>Your account</h2>
      <p>Keep your password safe. You&apos;re responsible for activity on your account. Don&apos;t impersonate others or create accounts to evade a suspension.</p>
      <h2>Your content</h2>
      <p>You own what you write. You give Lowkie a limited licence to store, display and process it to run the service (for example, rendering your public answers and story cards). When you make an answer public, the anonymous question it responds to becomes public too, so only publish questions you&apos;re comfortable sharing.</p>
      <h2>Acceptable use</h2>
      <p>Follow our <Link href="/guidelines">Community Guidelines</Link>. No harassment, threats, hate, sexual content involving minors, doxxing, spam, or attempts to unmask senders. We may remove content and suspend or ban accounts that break the rules. You can appeal decisions from Settings.</p>
      <h2>Anonymity</h2>
      <p>We protect sender anonymity from other users, but we may disclose information when required by law or to prevent serious harm, as described in our <Link href="/privacy">Privacy Policy</Link>. There is no paid identity-reveal feature.</p>
      <h2>Service changes</h2>
      <p>Lowkie is provided “as is”. We may change or discontinue features. We&apos;ll give reasonable notice of material changes to these terms.</p>
      <h2>Liability</h2>
      <p>To the extent permitted by law, Lowkie isn&apos;t liable for content sent by other users or for indirect losses. Nothing in these terms limits rights you have under applicable consumer protection law.</p>
      <h2>Governing law</h2>
      <p>These terms are governed by the laws of the Republic of Ghana, without prejudice to mandatory protections of the country where you live.</p>
      <h2>Contact</h2>
      <p>legal@lowkie.link</p>
    </Prose>
  );
}

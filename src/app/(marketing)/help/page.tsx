import type { Metadata } from "next";
import Link from "next/link";
import { Prose } from "@/components/marketing/prose";

export const metadata: Metadata = { title: "Help & Safety", alternates: { canonical: "/help" } };

const FAQ = [
  { q: "Can people see who sent a message?", a: "No. Recipients only see the message text and time. There is no paid reveal feature." },
  { q: "Do my friends need an account to message me?", a: "No. Anyone with your link can send a message without signing up." },
  { q: "What's Reveal-Eligible?", a: "An optional choice for signed-in senders. Nothing is revealed today. It only records consent for a possible future feature, which would show just your public display name and username. Anonymous Forever is the default." },
  { q: "How do I post my answer to Instagram or Snapchat?", a: "Answer a message, tap “Save & create story”, then choose Instagram or Snapchat. We save the image and copy your link; you post it from the app. Browsers can't post to those apps directly." },
  { q: "How do I install Lowkie?", a: "Android/desktop Chrome or Edge: use “Install app” from the menu or the in-app prompt. iPhone: open in Safari → Share → Add to Home Screen." },
  { q: "Someone is sending me hurtful messages.", a: "Open the message and tap Block sender. They can't message you again and won't be told. Tap Report so our team can review. You can also pause your link in Settings." },
  { q: "How do I delete my account?", a: "Settings → Account → Delete my account. You can download your data first." },
];

export default function HelpPage() {
  return (
    <Prose title="Help & Safety">
      {FAQ.map((f) => (
        <section key={f.q}>
          <h2>{f.q}</h2>
          <p>{f.a}</p>
        </section>
      ))}
      <h2>Need urgent help?</h2>
      <p>If you or someone else is in immediate danger, contact local emergency services. In Ghana call <strong>112</strong> (or Police <strong>191</strong>). For mental-health support in Ghana you can reach the Mental Health Authority helplines; elsewhere, find services at <a href="https://findahelpline.com" target="_blank" rel="noopener noreferrer">findahelpline.com</a>.</p>
      <p>Read our <Link href="/guidelines">Community Guidelines</Link> and <Link href="/privacy">Privacy Policy</Link>. Contact: support@lowkie.link</p>
    </Prose>
  );
}

import Link from "next/link";
import { Bot, EyeOff, Flag, Link2, Megaphone, Share2, ShieldCheck, Smartphone, Sparkles, UserX } from "lucide-react";
import { HeroPhone } from "@/components/marketing/hero-phone";
import { JsonLd } from "@/components/seo/json-ld";
import { APP_DESCRIPTION, APP_NAME } from "@/lib/constants";
import { publicAppUrl } from "@/lib/utils";
import { buttonClass } from "@/components/ui/button";
import { STORY_THEMES } from "@/lib/story-card/themes";
import { getViewer } from "@/server/auth/viewer";

const STEPS = [
  { n: "01", title: "Grab your link", body: "Pick a username. Your anonymous link is ready in seconds.", icon: Link2, color: "bg-lime" },
  { n: "02", title: "Post & share", body: "Post things like “confession time 🤫”. Each post gets its own link and story card for WhatsApp, Instagram, Snapchat, TikTok and X.", icon: Share2, color: "bg-[#B9A6FF]" },
  { n: "03", title: "Answer it loud", body: "Turn the best messages into gorgeous story cards and post them back.", icon: Megaphone, color: "bg-coral" },
];

const SAFETY = [
  { icon: EyeOff, title: "Truly anonymous", body: "Recipients never see names, emails, numbers, IPs or devices. No paid reveals. Ever." },
  { icon: ShieldCheck, title: "AI-assisted safety", body: "Hurtful messages get flagged and blurred. Real people review serious reports." },
  { icon: Flag, title: "Report in one tap", body: "Report or block any sender without ever opening their message." },
  { icon: UserX, title: "You're in control", body: "Pause your link, keep answers private, delete your account and data anytime." },
];

export default async function LandingPage() {
  const viewer = await getViewer();
  const primary = viewer?.profile ? { href: "/home", label: "Open your inbox" } : { href: "/register", label: "Get your free link" };
  const base = publicAppUrl();
  return (
    <>
      <JsonLd
        data={[
          { "@context": "https://schema.org", "@type": "Organization", name: APP_NAME, url: base, logo: `${base}/icons/icon-512.png` },
          { "@context": "https://schema.org", "@type": "WebSite", name: APP_NAME, url: base, description: APP_DESCRIPTION, inLanguage: "en" },
          {
            "@context": "https://schema.org",
            "@type": "WebApplication",
            name: APP_NAME,
            url: base,
            description: APP_DESCRIPTION,
            applicationCategory: "SocialNetworkingApplication",
            operatingSystem: "Any (installable web app: Android, iOS, desktop)",
            offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
          },
        ]}
      />
      <section className="grain relative overflow-hidden">
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-safe pb-16 pt-10 md:grid-cols-[1.1fr_0.9fr] md:pb-24 md:pt-16">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full border-2 border-ink bg-surface px-3 py-1 text-sm font-bold">
              <span className="size-2 rounded-full bg-coral" aria-hidden="true" /> Anonymous Q&amp;A, made for your stories
            </p>
            <h1 className="mt-5 text-balance text-[clamp(2.75rem,9vw,5.5rem)] font-extrabold leading-[0.95]">
              Say it <span className="relative inline-block">lowkie<svg className="absolute -bottom-2 left-0 w-full" viewBox="0 0 200 12" preserveAspectRatio="none" aria-hidden="true"><path d="M2 9C50 2 150 2 198 7" stroke="#C8F560" strokeWidth="6" fill="none" strokeLinecap="round" /></svg></span>.
              <br />
              Answer it <span className="text-coral">loud.</span>
            </h1>
            <p className="mt-5 max-w-md text-lg text-muted">Get honest, anonymous messages from friends, classmates and followers, then turn your favourite answers into stories everyone wants to reply to.</p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link href={primary.href} className={buttonClass("primary", "lg")}>{primary.label}</Link>
              <Link href="/answers" className={buttonClass("outline", "lg")}>See what people answer</Link>
            </div>
            <p className="mt-5 text-sm font-semibold text-muted">Free · No app store needed · Works on any phone</p>
          </div>
          <HeroPhone />
        </div>
      </section>

      <section aria-labelledby="how" className="border-y-2 border-ink bg-spotlight py-16 text-cream">
        <div className="mx-auto max-w-6xl px-safe">
          <h2 id="how" className="text-4xl font-extrabold sm:text-5xl">How it works</h2>
          <ol className="mt-10 grid gap-4 md:grid-cols-3">
            {STEPS.map(({ n, title, body, icon: Icon, color }) => (
              <li key={n} className="rounded-[2rem] border-2 border-cream/20 bg-white/5 p-6">
                <div className="flex items-center justify-between">
                  <span className={`inline-flex size-12 items-center justify-center rounded-2xl border-2 border-ink text-[#16121F] ${color}`}><Icon className="size-6" aria-hidden="true" /></span>
                  <span className="font-display text-5xl font-extrabold text-cream/15">{n}</span>
                </div>
                <h3 className="mt-6 text-2xl font-extrabold">{title}</h3>
                <p className="mt-2 text-cream/70">{body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section aria-labelledby="cards" className="mx-auto max-w-6xl px-safe py-20">
        <div className="grid items-center gap-10 md:grid-cols-2">
          <div>
            <h2 id="cards" className="text-4xl font-extrabold sm:text-5xl">Story cards that actually look good</h2>
            <p className="mt-4 text-lg text-muted">Eight hand-tuned themes. Crisp 1080×1920 exports with safe margins for Instagram, Snapchat, WhatsApp and TikTok. One tap adds your link so the next message finds you.</p>
          </div>
          <ul className="grid grid-cols-4 gap-3" aria-label="Story themes">
            {Object.values(STORY_THEMES).map((t, i) => (
              <li key={t.id} className={`aspect-[9/16] rounded-2xl border-2 border-ink shadow-pop ${i % 2 ? "translate-y-4" : ""}`} style={{ background: t.swatch }}>
                <span className="sr-only">{t.label}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section aria-labelledby="ai" className="mx-auto max-w-6xl px-safe pb-20">
        <div className="grid gap-4 md:grid-cols-[1.2fr_1fr]">
          <div className="rounded-[2rem] border-2 border-ink bg-[#B9A6FF] p-8 text-[#16121F] shadow-pop">
            <Sparkles className="size-8" aria-hidden="true" />
            <h2 id="ai" className="mt-4 text-3xl font-extrabold sm:text-4xl">Never stuck for what to post</h2>
            <p className="mt-3 text-lg font-medium">Fresh questions by vibe (crushes, school, deep talk, funny, challenges) plus a reply assistant that helps you answer funny, flirty, witty or savage (but kind). You always edit before posting.</p>
          </div>
          <div className="flex flex-col justify-between rounded-[2rem] border-2 border-ink bg-lime p-8 text-[#16121F] shadow-pop">
            <Smartphone className="size-8" aria-hidden="true" />
            <div>
              <h2 className="mt-4 text-3xl font-extrabold">Install it like an app</h2>
              <p className="mt-2 font-medium">Add Lowkie to your home screen on Android or iPhone: full screen, one tap away, no app store.</p>
            </div>
          </div>
        </div>
      </section>

      <section aria-labelledby="safety" className="border-t-2 border-ink/10 bg-surface-2 py-20">
        <div className="mx-auto max-w-6xl px-safe">
          <h2 id="safety" className="max-w-2xl text-4xl font-extrabold sm:text-5xl">Anonymous, not lawless.</h2>
          <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {SAFETY.map(({ icon: Icon, title, body }) => (
              <li key={title} className="rounded-[2rem] border-2 border-ink bg-surface p-6">
                <Icon className="size-7" aria-hidden="true" />
                <h3 className="mt-4 text-xl font-extrabold">{title}</h3>
                <p className="mt-2 text-muted">{body}</p>
              </li>
            ))}
          </ul>
          <p className="mt-8 flex items-center gap-2 text-sm text-muted"><Bot className="size-4" aria-hidden="true" /> AI only flags content for review. Account decisions are made by people, and you can always appeal.</p>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-safe py-20 text-center">
        <h2 className="mx-auto max-w-3xl text-balance text-4xl font-extrabold sm:text-6xl">Your people have things to say. Let them.</h2>
        <Link href={primary.href} className={buttonClass("primary", "lg", "mt-8")}>{primary.label}</Link>
      </section>
    </>
  );
}

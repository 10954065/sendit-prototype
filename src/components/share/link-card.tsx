"use client";

import { Check, Copy, MessageSquare, RefreshCw, Share2 } from "lucide-react";
import { useEffect, useState } from "react";
import { useClientValue } from "@/lib/use-client-value";
import { ActionTile, SocialTile } from "./social-icons";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { api } from "@/lib/api-client";
import { canNativeShare, copyText, facebookUrl, haptic, nativeShare, openSnapchat, shareImageToApp, smsUrl, telegramUrl, trackShare, whatsappUrl, xUrl, type StoryApp } from "@/lib/share";
import { LinkPreview } from "./link-preview";
import { canvasToBlob, renderPromptCard } from "@/lib/story-card/render";
import { publicAppUrl } from "@/lib/utils";

interface LinkCardProps {
  username: string;
  shortCode: string | null;
  prompt: string;
  autoOpenShare?: boolean;
  allowRegenerate?: boolean;
}

export function LinkCard({ username, shortCode, prompt, autoOpenShare, allowRegenerate }: LinkCardProps) {
  const toast = useToast();
  const [copied, setCopied] = useState(false);
  const [code, setCode] = useState(shortCode);
  const [regenerating, setRegenerating] = useState(false);
  const native = useClientValue(canNativeShare, false);
  const base = publicAppUrl();
  const link = `${base}/send/${username}`;
  const shortLink = code ? `${base}/s/${code}` : link;
  const shareText = `${prompt} 👀
Reply anonymously on Lowkie:`;
  // A story image of the prompt, prepared quietly on phones so story apps are one tap away.
  const [storyFile, setStoryFile] = useState<File | null>(null);

  useEffect(() => {
    if (!native) return;
    let cancelled = false;
    const timer = window.setTimeout(() => {
      renderPromptCard({ text: prompt, themeId: "gradient", label: `@${username}` })
        .then(canvasToBlob)
        .then((blob) => {
          if (!cancelled) setStoryFile(new File([blob], "lowkie-link.png", { type: "image/png" }));
        })
        .catch(() => undefined);
    }, 600);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [native, prompt, shortLink, username]);

  useEffect(() => {
    if (autoOpenShare && canNativeShare()) void share();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoOpenShare]);

  async function copy() {
    if (await copyText(link)) {
      setCopied(true);
      haptic();
      trackShare({ target: "link", channel: "copy_link" });
      toast.show("Link copied! Paste it in your bio or story", { tone: "success" });
      window.setTimeout(() => setCopied(false), 2000);
    } else {
      toast.show("Couldn't copy. Long-press the link to copy it.", { tone: "error" });
    }
  }

  const COPY_HINTS = {
    instagram: { channel: "instagram_export", hint: "Link copied. In Instagram, paste it in your bio or a story link sticker." },
    snapchat: { channel: "snapchat_export", hint: "Link copied. In Snapchat, add it to a snap with the 📎 link tool." },
    tiktok: { channel: "tiktok_export", hint: "Link copied. In TikTok, paste it in your bio or a video caption." },
  } as const;

  async function copyFor(network: keyof typeof COPY_HINTS) {
    const { channel, hint } = COPY_HINTS[network];
    if (await copyText(`${shortLink}?src=${network}`)) {
      haptic();
      trackShare({ target: "link", channel });
      toast.show(hint, { tone: "success", durationMs: 6000 });
    } else {
      toast.show("Couldn't copy. Long-press your link to copy it.", { tone: "error" });
    }
  }

  const APP_NAMES: Record<StoryApp, string> = { instagram: "Instagram", snapchat: "Snapchat", tiktok: "TikTok" };

  /** One tap, like NGL: image to the share menu (or the link itself), link copied for the sticker. */
  async function toApp(app: StoryApp) {
    const appLink = `${shortLink}?src=${app}`;
    const { channel } = COPY_HINTS[app];
    if (app === "snapchat") {
      // Like sharing from X: Snapchat's camera opens with your card and the link attached.
      haptic();
      trackShare({ target: "link", channel });
      openSnapchat(`${link}?src=snapchat`);
      return;
    }
    const done = () => {
      haptic();
      trackShare({ target: "link", channel });
      toast.show(`Link copied 📋 In ${APP_NAMES[app]}, add it as a link sticker on the 🔗 pill`, { tone: "success", durationMs: 7000 });
    };
    if (storyFile) {
      const r = await shareImageToApp(storyFile, appLink);
      if (r === "shared") return done();
      if (r === "cancelled") return;
    } else if (native) {
      void copyText(appLink);
      const r = await nativeShare({ text: shareText, url: appLink });
      if (r === "shared") return done();
      if (r === "cancelled") return;
    }
    await copyFor(app);
  }

  async function share() {
    const r = await nativeShare({ title: "Send me an anonymous message", text: shareText, url: `${shortLink}?src=share` });
    if (r === "shared") trackShare({ target: "link", channel: "native" });
    if (r === "unsupported") await copy();
  }

  async function regenerate() {
    setRegenerating(true);
    const res = await api<{ code: string }>("/api/links", { method: "POST" });
    setRegenerating(false);
    if (res.ok && res.data) {
      setCode(res.data.code);
      toast.show("New short link created. The old one no longer works.", { tone: "success" });
    } else toast.show(res.error?.message ?? "Couldn't create a new link", { tone: "error" });
  }

  return (
    <section aria-labelledby="link-card-title" className="overflow-hidden rounded-[2rem] border-2 border-ink bg-coral text-[#16121F] shadow-pop">
      <div className="p-5">
        <h2 id="link-card-title" className="font-display text-xl font-extrabold">Your anonymous link</h2>
        <p className="text-sm font-medium opacity-80">Share it anywhere. People can message you without an account.</p>
        <div className="mt-4 flex items-center gap-2 rounded-2xl border-2 border-ink bg-cream p-1.5 pl-4">
          <span data-testid="my-link" className="min-w-0 flex-1 break-all text-sm font-bold leading-snug sm:text-base">{link.replace(/^https?:\/\//, "")}</span>
          <Button size="sm" variant="dark" onClick={copy} aria-label="Copy link">
            {copied ? <Check className="size-4" /> : <Copy className="size-4" />} {copied ? "Copied" : "Copy"}
          </Button>
        </div>
      </div>
      <div className="space-y-3 border-t-2 border-ink bg-cream p-3 text-[#16121F]">
        <LinkPreview compact preview={{ image: `/u/${username}/opengraph-image`, title: `Send @${username} an anonymous message`, description: prompt, url: link }} className="border-ink/20 bg-white" />
        {native ? (
          <Button block variant="primary" onClick={share}><Share2 className="size-4" /> Share my link</Button>
        ) : null}
        <div className="grid grid-cols-4 gap-x-1 gap-y-2 sm:grid-cols-8" role="group" aria-label="Share your link on">
          <SocialTile network="whatsapp" href={whatsappUrl(`${shareText} ${shortLink}?src=whatsapp`)} onClick={() => trackShare({ target: "link", channel: "whatsapp" })} testId="link-whatsapp" />
          <SocialTile network="instagram" ariaLabel="Share your link to Instagram" onClick={() => void toApp("instagram")} testId="link-instagram" />
          <SocialTile network="snapchat" ariaLabel="Share your link to Snapchat" onClick={() => void toApp("snapchat")} testId="link-snapchat" />
          <SocialTile network="tiktok" ariaLabel="Share your link to TikTok" onClick={() => void toApp("tiktok")} testId="link-tiktok" />
          <SocialTile network="x" ariaLabel="Post your link on X" href={xUrl(shareText, `${shortLink}?src=x`)} onClick={() => trackShare({ target: "link", channel: "x" })} testId="link-x" />
          <SocialTile network="facebook" href={facebookUrl(`${shortLink}?src=facebook`)} onClick={() => trackShare({ target: "link", channel: "facebook" })} testId="link-facebook" />
          <SocialTile network="telegram" href={telegramUrl(shareText, `${shortLink}?src=telegram`)} onClick={() => trackShare({ target: "link", channel: "telegram" })} testId="link-telegram" />
          <ActionTile icon={<MessageSquare className="size-6" />} label="Messages" href={smsUrl(`${shareText} ${shortLink}?src=sms`)} onClick={() => trackShare({ target: "link", channel: "sms" })} testId="link-sms" />
        </div>
      </div>
      {code ? (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t-2 border-ink/20 bg-cream px-5 py-3 text-sm">
          <span className="text-[#4b4357]">Short link: <strong className="text-[#16121F]">{shortLink.replace(/^https?:\/\//, "")}</strong></span>
          {allowRegenerate ? (
            <button type="button" onClick={regenerate} disabled={regenerating} className="inline-flex min-h-10 items-center gap-1 font-bold underline">
              <RefreshCw className="size-3.5" /> New short link
            </button>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}

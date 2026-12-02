"use client";

import { Check, Copy, RefreshCw, Share2 } from "lucide-react";
import { useEffect, useState } from "react";
import { useClientValue } from "@/lib/use-client-value";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { api } from "@/lib/api-client";
import { canNativeShare, copyText, facebookUrl, haptic, nativeShare, trackShare, whatsappUrl, xUrl } from "@/lib/share";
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

  useEffect(() => {
    if (autoOpenShare && canNativeShare()) void share();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoOpenShare]);

  async function copy() {
    if (await copyText(link)) {
      setCopied(true);
      haptic();
      trackShare({ target: "link", channel: "copy_link" });
      toast.show("Link copied — paste it in your bio or story", { tone: "success" });
      window.setTimeout(() => setCopied(false), 2000);
    } else {
      toast.show("Couldn't copy. Long-press the link to copy it.", { tone: "error" });
    }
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
          <span data-testid="my-link" className="min-w-0 flex-1 truncate font-bold">{link.replace(/^https?:\/\//, "")}</span>
          <Button size="sm" variant="dark" onClick={copy} aria-label="Copy link">
            {copied ? <Check className="size-4" /> : <Copy className="size-4" />} {copied ? "Copied" : "Copy"}
          </Button>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2 border-t-2 border-ink bg-cream p-3 sm:grid-cols-4">
        {native ? (
          <Button size="sm" variant="primary" onClick={share}><Share2 className="size-4" /> Share</Button>
        ) : null}
        <a
          className="inline-flex h-10 items-center justify-center gap-1.5 rounded-full bg-[#25D366] px-4 text-sm font-bold text-[#0b2a17]"
          href={whatsappUrl(`${shareText} ${shortLink}?src=whatsapp`)}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => trackShare({ target: "link", channel: "whatsapp" })}
        >
          WhatsApp
        </a>
        <a
          className="inline-flex h-10 items-center justify-center rounded-full bg-ink px-4 text-sm font-bold text-bg"
          href={xUrl(shareText, `${shortLink}?src=x`)}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => trackShare({ target: "link", channel: "x" })}
        >
          Post on X
        </a>
        <a
          className="inline-flex h-10 items-center justify-center rounded-full bg-[#1877F2] px-4 text-sm font-bold text-white"
          href={facebookUrl(`${shortLink}?src=facebook`)}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => trackShare({ target: "link", channel: "facebook" })}
        >
          Facebook
        </a>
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

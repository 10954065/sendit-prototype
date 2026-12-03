"use client";

import { Check, Copy, Download, MessageSquare, Share2 } from "lucide-react";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";
import { useToast } from "@/components/ui/toast";
import { canShareFiles, copyText, downloadBlob, facebookUrl, haptic, nativeShare, openSnapchat, shareImageToApp, smsUrl, telegramUrl, trackShare, whatsappUrl, xUrl, type ShareChannel, type StoryApp } from "@/lib/share";
import { useClientValue } from "@/lib/use-client-value";
import { LinkPreview, type LinkPreviewInfo } from "@/components/share/link-preview";
import { ActionTile, SocialBadge, SocialTile } from "@/components/share/social-icons";

export interface ShareSheetProps {
  open: boolean;
  onClose: () => void;
  blob: Blob | null;
  filename: string;
  /** Main link people should open (answer page, post link, or send link). Null = share without any link. */
  link: string | null;
  /** Link copied for Instagram/Snapchat link stickers (usually the reply link). Null = copy nothing. */
  stickerLink: string | null;
  /**
   * Link Snapchat attaches under its sticker card when it opens the camera (like sharing from X).
   * Defaults to `link`. Null sends the story image through the share menu instead.
   */
  snapLink?: string | null;
  /** How the link unfurls in chats, shown before sharing. */
  preview?: LinkPreviewInfo | null;
  /** Text that goes with the link in WhatsApp / native share. */
  caption: string;
  target: "answer" | "prompt" | "link";
  answerId?: string;
  title?: string;
  description?: string;
  copyLabel?: string;
}

type Guide = StoryApp | null;

/** Guides when sharing just the image, with no link to paste. */
const NO_LINK_STEPS: Record<StoryApp, string[]> = {
  instagram: ["We saved the image to your device.", "Open Instagram and tap + → Story.", "Pick the Lowkie image from your gallery and share."],
  snapchat: ["We saved the image to your device.", "Open Snapchat → Memories → Camera Roll and pick the image.", "Send it to your Story."],
  tiktok: ["We saved the image to your device.", "Open TikTok → + → Upload and choose the image (photo mode).", "Post it."],
};

const GUIDES: Record<Exclude<Guide, null>, { name: string; channel: ShareChannel; steps: string[] }> = {
  instagram: {
    name: "Instagram Stories",
    channel: "instagram_export",
    steps: [
      "We saved the image to your device and copied your link.",
      "Open Instagram and tap + → Story.",
      "Pick the Lowkie image from your gallery.",
      "Tap the sticker icon → Link and paste your link.",
      "Tap “Customize sticker text”, type Lowkie, and drop it on the 🔗 pill. Share.",
    ],
  },
  snapchat: {
    name: "Snapchat",
    channel: "snapchat_export",
    steps: [
      "We saved the image to your device and copied your link.",
      "Open Snapchat → Memories → Camera Roll and pick the image.",
      "Tap the 📎 paperclip and paste your link. It shows as “Lowkie ›”.",
      "Drop it on the 🔗 pill and send to your Story.",
    ],
  },
  tiktok: {
    name: "TikTok",
    channel: "tiktok_export",
    steps: [
      "We saved the image to your device and copied your link.",
      "Open TikTok → + → Upload and choose the image (photo mode).",
      "Paste your link in the caption or your bio.",
      "Post it.",
    ],
  },
};

/**
 * One-tap sharing like NGL: on phones, Instagram / Snapchat / TikTok hand the image
 * straight to the phone's share menu (where those apps are listed) and copy the link
 * for the link sticker. WhatsApp, X, Facebook and Messages open directly with the link.
 * Computers have no share menu, so there Snapchat opens its web share page and the
 * others fall back to a save-and-upload guide. We never claim something was posted.
 */
export function ShareSheet({ open, onClose, blob, filename, link, stickerLink, snapLink, preview, caption, target, answerId, title = "Share", description, copyLabel = "Copy link" }: ShareSheetProps) {
  const toast = useToast();
  const [guide, setGuide] = useState<Guide>(null);
  const [copied, setCopied] = useState(false);
  const file = useMemo(() => (blob ? new File([blob], filename, { type: "image/png" }) : null), [blob, filename]);
  const fileShare = useClientValue(() => (file ? canShareFiles(file) : false), false);
  const track = (channel: ShareChannel) => trackShare({ target, channel, answerId });
  /** The caption, plus the link when there is one. */
  const withLink = (text: string) => (link ? `${text} ${link}` : text);

  function save(channel: ShareChannel = "download") {
    if (!blob || !file) return;
    downloadBlob(blob, file.name);
    haptic();
    track(channel);
  }

  async function shareImage() {
    if (!file) return;
    const r = await nativeShare({ files: [file], text: withLink(caption), title });
    if (r === "shared") {
      track("native");
      toast.show("Shared from your share sheet", { tone: "success" });
    } else if (r === "unsupported") {
      save();
      toast.show("Sharing files isn't supported here, so the image was saved instead.");
    }
  }

  async function copyLink() {
    if (await copyText(withLink(caption))) {
      setCopied(true);
      track("copy_link");
      toast.show("Copied! Paste it anywhere", { tone: "success" });
      window.setTimeout(() => setCopied(false), 1800);
    }
  }

  async function exportFor(g: Exclude<Guide, null>) {
    save(GUIDES[g].channel);
    if (stickerLink) await copyText(stickerLink);
    setGuide(g);
  }

  /** Must run straight from the tap: the share menu only opens inside the user gesture. */
  async function toApp(app: StoryApp) {
    const name = GUIDES[app].name;
    const snapTarget = snapLink === undefined ? link : snapLink;
    if (app === "snapchat" && snapTarget) {
      // Snapchat's camera opens with this link's sticker card and the link attached.
      track("snapchat_export");
      haptic();
      openSnapchat(snapTarget);
      return;
    }
    if (file && fileShare) {
      const r = await shareImageToApp(file, stickerLink);
      if (r === "shared") {
        track(GUIDES[app].channel);
        toast.show(stickerLink ? `Link copied 📋 In ${name}, add it as a link sticker on the 🔗 pill` : `Sent to your share menu. Pick ${name} there`, { tone: "success", durationMs: 7000 });
        return;
      }
      if (r === "cancelled") return;
    }
    await exportFor(app);
  }

  return (
    <Sheet open={open} onClose={() => { setGuide(null); onClose(); }} title={guide ? `Post to ${GUIDES[guide].name}` : title} description={guide ? undefined : description}>
      {guide ? (
        <div className="space-y-4">
          <div className="flex items-center gap-3 rounded-2xl bg-surface-2 p-3">
            <SocialBadge network={guide} size={44} />
            <p className="text-sm font-semibold">{stickerLink ? "Image saved and link copied." : "Image saved."} Now open {GUIDES[guide].name}.</p>
          </div>
          <ol className="space-y-3">
            {(stickerLink ? GUIDES[guide].steps : NO_LINK_STEPS[guide]).map((s, i) => (
              <li key={s} className="flex gap-3">
                <span className="inline-flex size-7 shrink-0 items-center justify-center rounded-full bg-lime text-sm font-extrabold text-[#16121F]">{i + 1}</span>
                <span className="pt-0.5">{s}</span>
              </li>
            ))}
          </ol>
          <p className="rounded-2xl bg-surface-2 p-3 text-sm text-muted">Lowkie can&apos;t post for you: {GUIDES[guide].name} doesn&apos;t allow websites to publish directly. You stay in control.</p>
          <div className="flex gap-2">
            <Button variant="soft" onClick={() => save(GUIDES[guide].channel)}><Download className="size-4" /> Save again</Button>
            <Button variant="dark" onClick={() => setGuide(null)}>Done</Button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {preview ? <LinkPreview preview={preview} /> : null}
          {fileShare ? (
            <Button variant="primary" block onClick={shareImage} data-testid="share-native"><Share2 className="size-4" /> {link ? "Share image + link" : "Share image"}</Button>
          ) : null}
          <div className="grid grid-cols-4 gap-x-0.5 gap-y-3" role="group" aria-label="Share to">
            <SocialTile network="whatsapp" href={whatsappUrl(withLink(caption))} onClick={() => track("whatsapp")} testId="share-whatsapp" />
            <SocialTile network="instagram" ariaLabel="Share to Instagram Stories" onClick={() => void toApp("instagram")} testId="share-instagram" />
            <SocialTile network="snapchat" ariaLabel="Share to Snapchat" onClick={() => void toApp("snapchat")} testId="share-snapchat" />
            <SocialTile network="tiktok" ariaLabel="Share to TikTok" onClick={() => void toApp("tiktok")} testId="share-tiktok" />
            <SocialTile network="x" label="X" ariaLabel="Post on X" href={xUrl(caption, link)} onClick={() => track("x")} testId="share-x" />
            {/* Facebook and Telegram only share links, so they sit out "reply only" shares. */}
            {link ? <SocialTile network="facebook" href={facebookUrl(link)} onClick={() => track("facebook")} testId="share-facebook" /> : null}
            {link ? <SocialTile network="telegram" href={telegramUrl(caption, link)} onClick={() => track("telegram")} testId="share-telegram" /> : null}
            <ActionTile icon={<MessageSquare className="size-6" />} label="Messages" href={smsUrl(withLink(caption))} onClick={() => track("sms")} testId="share-sms" />
            <ActionTile icon={<Download className="size-6" />} label="Save image" onClick={() => save()} testId="share-download" />
          </div>
          <button type="button" onClick={copyLink} data-testid="share-copy" className="flex min-h-12 w-full items-center gap-3 rounded-2xl border-2 border-line px-4 text-left hover:border-ink/40">
            {copied ? <Check className="size-5 text-success" /> : <Copy className="size-5" />}
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-bold">{copyLabel}</span>
              <span className="block overflow-hidden text-ellipsis whitespace-nowrap text-xs text-muted">{link ?? caption}</span>
            </span>
          </button>
          {!fileShare ? <p className="text-xs text-muted">{link ? "Tip: on WhatsApp, attach the saved image to your status and paste your link." : "Tip: on WhatsApp, attach the saved image to your status."}</p> : null}
        </div>
      )}
    </Sheet>
  );
}

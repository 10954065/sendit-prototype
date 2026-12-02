"use client";

import { Camera, Check, Copy, Download, Share2 } from "lucide-react";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";
import { useToast } from "@/components/ui/toast";
import { canShareFiles, copyText, downloadBlob, facebookUrl, haptic, nativeShare, trackShare, whatsappUrl, xUrl, type ShareChannel } from "@/lib/share";
import { useClientValue } from "@/lib/use-client-value";

export interface ShareSheetProps {
  open: boolean;
  onClose: () => void;
  blob: Blob | null;
  filename: string;
  /** Main link people should open (answer page, post link, or send link). */
  link: string;
  /** Link copied for Instagram/Snapchat link stickers (usually the reply link). */
  stickerLink: string;
  /** Text that goes with the link in WhatsApp / native share. */
  caption: string;
  target: "answer" | "prompt" | "link";
  answerId?: string;
  title?: string;
  description?: string;
  copyLabel?: string;
}

type Guide = "instagram" | "snapchat" | "tiktok" | null;

const GUIDES: Record<Exclude<Guide, null>, { name: string; channel: ShareChannel; steps: string[] }> = {
  instagram: {
    name: "Instagram Stories",
    channel: "instagram_export",
    steps: [
      "We saved the image to your device and copied your link.",
      "Open Instagram and tap + → Story.",
      "Pick the Lowkie image from your gallery.",
      "Tap the sticker icon → Link, paste your link, then share.",
    ],
  },
  snapchat: {
    name: "Snapchat",
    channel: "snapchat_export",
    steps: [
      "We saved the image to your device and copied your link.",
      "Open Snapchat → Memories → Camera Roll and pick the image.",
      "Tap the 📎 paperclip, paste your link.",
      "Send to your Story.",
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
 * Honest sharing: we only ever say an image was *saved* or a share sheet was
 * *opened*. Browsers can't post to Instagram/Snapchat/TikTok directly, so those
 * use an export-and-upload guide.
 */
export function ShareSheet({ open, onClose, blob, filename, link, stickerLink, caption, target, answerId, title = "Share", description, copyLabel = "Copy link" }: ShareSheetProps) {
  const toast = useToast();
  const [guide, setGuide] = useState<Guide>(null);
  const [copied, setCopied] = useState(false);
  const file = useMemo(() => (blob ? new File([blob], filename, { type: "image/png" }) : null), [blob, filename]);
  const fileShare = useClientValue(() => (file ? canShareFiles(file) : false), false);
  const track = (channel: ShareChannel) => trackShare({ target, channel, answerId });

  function save(channel: ShareChannel = "download") {
    if (!blob || !file) return;
    downloadBlob(blob, file.name);
    haptic();
    track(channel);
  }

  async function shareImage() {
    if (!file) return;
    const r = await nativeShare({ files: [file], text: `${caption} ${link}`, title });
    if (r === "shared") {
      track("native");
      toast.show("Shared from your share sheet", { tone: "success" });
    } else if (r === "unsupported") {
      save();
      toast.show("Sharing files isn't supported here, so the image was saved instead.");
    }
  }

  async function copyLink() {
    if (await copyText(`${caption} ${link}`)) {
      setCopied(true);
      track("copy_link");
      toast.show("Copied! Paste it anywhere", { tone: "success" });
      window.setTimeout(() => setCopied(false), 1800);
    }
  }

  async function exportFor(g: Exclude<Guide, null>) {
    save(GUIDES[g].channel);
    await copyText(stickerLink);
    setGuide(g);
  }

  return (
    <Sheet open={open} onClose={() => { setGuide(null); onClose(); }} title={guide ? `Post to ${GUIDES[guide].name}` : title} description={guide ? undefined : description}>
      {guide ? (
        <div className="space-y-4">
          <ol className="space-y-3">
            {GUIDES[guide].steps.map((s, i) => (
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
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2">
            {fileShare ? (
              <Button variant="primary" onClick={shareImage} className="col-span-2" data-testid="share-native"><Share2 className="size-4" /> Share image + link</Button>
            ) : null}
            <Button variant="dark" onClick={() => save()} data-testid="share-download"><Download className="size-4" /> Save image</Button>
            <a
              href={whatsappUrl(`${caption} ${link}`)}
              target="_blank"
              rel="noopener noreferrer"
              data-testid="share-whatsapp"
              onClick={() => track("whatsapp")}
              className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-[#25D366] px-5 font-bold text-[#0b2a17]"
            >
              WhatsApp
            </a>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <Button variant="soft" size="sm" className="whitespace-nowrap px-2 text-[13px]" onClick={() => exportFor("instagram")}><Camera className="size-4" /> Instagram</Button>
            <Button variant="soft" size="sm" className="whitespace-nowrap px-2 text-[13px]" onClick={() => exportFor("snapchat")}>👻 Snapchat</Button>
            <Button variant="soft" size="sm" className="whitespace-nowrap px-2 text-[13px]" onClick={() => exportFor("tiktok")}>🎵 TikTok</Button>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <a href={xUrl(caption, link)} target="_blank" rel="noopener noreferrer" onClick={() => track("x")} className="inline-flex h-10 items-center justify-center rounded-full bg-ink px-4 text-sm font-bold text-bg">Post on X</a>
            <a href={facebookUrl(link)} target="_blank" rel="noopener noreferrer" onClick={() => track("facebook")} className="inline-flex h-10 items-center justify-center rounded-full bg-[#1877F2] px-4 text-sm font-bold text-white">Facebook</a>
          </div>
          <button type="button" onClick={copyLink} data-testid="share-copy" className="flex min-h-12 w-full items-center gap-3 rounded-2xl border-2 border-line px-4 text-left hover:border-ink/40">
            {copied ? <Check className="size-5 text-success" /> : <Copy className="size-5" />}
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-bold">{copyLabel}</span>
              <span className="block overflow-hidden text-ellipsis whitespace-nowrap text-xs text-muted">{link}</span>
            </span>
          </button>
          {!fileShare ? <p className="text-xs text-muted">Tip: on WhatsApp, attach the saved image to your status and paste your link.</p> : null}
        </div>
      )}
    </Sheet>
  );
}

"use client";

import { Camera, ImageIcon, Link2, MessageSquareQuote, MoveVertical, Share2, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { ShareSheet } from "@/components/answer/share-sheet";
import { ThemePicker } from "@/components/answer/theme-picker";
import { usePostPhoto } from "@/components/posts/post-photo-picker";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { DEFAULT_REPLY_POSITION } from "@/lib/story-card/layout";
import { canvasToBlob } from "@/lib/story-card/render";
import { renderReplyCard, type ReplyCardInput } from "@/lib/story-card/reply-card";
import type { StoryThemeId } from "@/lib/story-card/themes";
import { cn } from "@/lib/utils";

/** Camera backgrounds fill the whole 1080×1920 story, so keep them sharp. */
const BACKGROUND_EDGE = 1920;

type Mode = "link" | "reply";

type Props = {
  messageId: string;
  reply: string;
  /** The question or post this reply answers, if any. */
  prompt: string | null;
  /** Where new people should go: the post's link if it's open, else your send link. */
  link: string;
  /** "prompt" when the reply came in on a post. */
  target: "prompt" | "link";
};

/** Live preview that redraws on every change (no debounce), so dragging the sticker feels direct. */
function ReplyPreview({ input, onMove }: { input: ReplyCardInput; onMove: (position: number) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const frame = useRef(0);
  const dragging = useRef(false);
  const key = JSON.stringify({ ...input, photo: input.photo?.key ?? null });

  useEffect(() => {
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => {
      if (canvas.current) void renderReplyCard(input, canvas.current).catch(() => undefined);
    });
    return () => cancelAnimationFrame(frame.current);
    // `key` captures every visual input; `input` itself is a fresh object each render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  function positionFrom(e: React.PointerEvent<HTMLDivElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    const fraction = (e.clientY - rect.top) / rect.height;
    onMove(Math.min(1, Math.max(0, (fraction - 0.2) / 0.6)));
  }

  return (
    <div
      className="relative mx-auto aspect-[9/16] w-full max-w-[300px] touch-none select-none overflow-hidden rounded-[1.75rem] border-2 border-ink bg-surface-2 shadow-pop"
      onPointerDown={(e) => {
        dragging.current = true;
        e.currentTarget.setPointerCapture(e.pointerId);
        positionFrom(e);
      }}
      onPointerMove={(e) => dragging.current && positionFrom(e)}
      onPointerUp={() => (dragging.current = false)}
      onPointerCancel={() => (dragging.current = false)}
      data-testid="reply-preview"
    >
      <canvas ref={canvas} width={1080} height={1920} className="h-full w-full" role="img" aria-label="Story preview of this reply" />
      <span className="pointer-events-none absolute right-2 top-2 inline-flex items-center gap-1 rounded-full bg-[#16121F]/70 px-2 py-1 text-[11px] font-bold text-white">
        <MoveVertical className="size-3.5" aria-hidden="true" /> Drag to move
      </span>
    </div>
  );
}

/**
 * Share an anonymous reply as is, without answering it first: with your link (so others
 * answer too) or just the reply, over a style or a photo from the camera or gallery.
 */
export function ReplyShareStudio({ messageId, reply, prompt, link, target }: Props) {
  const toast = useToast();
  const [mode, setMode] = useState<Mode>("link");
  const [theme, setTheme] = useState<StoryThemeId>("gradient");
  const [position, setPosition] = useState(DEFAULT_REPLY_POSITION);
  const [blob, setBlob] = useState<Blob | null>(null);
  const [shareOpen, setShareOpen] = useState(false);
  const [isRendering, setIsRendering] = useState(false);
  const cameraInput = useRef<HTMLInputElement>(null);
  const galleryInput = useRef<HTMLInputElement>(null);
  const showError = useCallback((message: string) => toast.show(message, { tone: "error" }), [toast]);
  const { photo, isPreparing, pick, clear } = usePostPhoto(showError, BACKGROUND_EDGE);

  const input: ReplyCardInput = {
    reply,
    prompt,
    label: prompt ? "Anonymous reply" : "Anonymous message",
    themeId: theme,
    withLink: mode === "link",
    position,
    photo: photo?.card ?? null,
  };

  async function openShare() {
    setIsRendering(true);
    try {
      const canvas = await renderReplyCard(input);
      setBlob(await canvasToBlob(canvas));
      setShareOpen(true);
    } catch (e) {
      toast.show(e instanceof Error ? e.message : "Couldn't create the image", { tone: "error" });
    } finally {
      setIsRendering(false);
    }
  }

  function photoInput(ref: React.RefObject<HTMLInputElement | null>, capture: boolean, testId: string) {
    return (
      <input
        ref={ref}
        type="file"
        accept="image/*"
        {...(capture ? { capture: "environment" as const } : {})}
        className="sr-only"
        data-testid={testId}
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void pick(file);
          e.target.value = "";
        }}
      />
    );
  }

  const caption = mode === "link" ? `${prompt ?? "Send me anonymous messages"} 👀 Reply anonymously:` : `“${reply}”`;

  return (
    <section aria-labelledby="reply-share-title" className="rounded-[2rem] border-2 border-ink bg-surface p-5 shadow-pop" data-testid="reply-share-studio">
      <div className="flex items-center gap-2">
        <span className="inline-flex size-9 items-center justify-center rounded-full bg-lime text-[#16121F]"><Share2 className="size-5" aria-hidden="true" /></span>
        <h2 id="reply-share-title" className="font-display text-xl font-extrabold">Share this reply</h2>
      </div>
      <p className="mt-1 text-sm text-muted">No need to answer first. Post it to your story as it is.</p>

      <div className="mt-4 grid grid-cols-2 gap-1 rounded-full border-2 border-line p-1" role="radiogroup" aria-label="What to share">
        {([
          { value: "link", label: "With my link", icon: Link2 },
          { value: "reply", label: "Reply only", icon: MessageSquareQuote },
        ] as const).map(({ value, label, icon: Icon }) => (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={mode === value}
            onClick={() => setMode(value)}
            data-testid={`reply-mode-${value}`}
            className={cn("inline-flex h-11 items-center justify-center gap-1.5 rounded-full text-sm font-bold", mode === value ? "bg-ink text-bg" : "")}
          >
            <Icon className="size-4" aria-hidden="true" /> {label}
          </button>
        ))}
      </div>
      <p className="mt-2 px-1 text-xs text-muted">
        {mode === "link"
          ? "A 🔗 Lowkie pill sits under the reply, like a Spotify share. Your link gets copied to add on it, so people can answer too."
          : "Just the reply, nothing under it. Your link still gets copied if you want a link sticker."}
      </p>

      <div className="mt-4">
        <p className="mb-2 text-sm font-bold">Background</p>
        {photoInput(cameraInput, true, "reply-camera-input")}
        {photoInput(galleryInput, false, "reply-gallery-input")}
        <div className="grid grid-cols-2 gap-2">
          <Button variant="soft" onClick={() => cameraInput.current?.click()} loading={isPreparing} data-testid="reply-camera">
            <Camera className="size-4" /> Take photo
          </Button>
          <Button variant="soft" onClick={() => galleryInput.current?.click()} disabled={isPreparing}>
            <ImageIcon className="size-4" /> From gallery
          </Button>
        </div>
        {photo ? (
          <button type="button" onClick={clear} className="mt-2 inline-flex min-h-11 items-center gap-1 text-sm font-bold underline" data-testid="reply-photo-remove">
            <X className="size-4" aria-hidden="true" /> Use a style instead of my photo
          </button>
        ) : null}
      </div>

      <div className="mt-4">
        <p className="mb-2 text-sm font-bold">{photo ? "Sticker style" : "Style"}</p>
        <ThemePicker value={theme} onChange={setTheme} />
      </div>

      <div className="mt-5">
        <ReplyPreview input={input} onMove={setPosition} />
      </div>

      <Button className="mt-5" size="lg" block onClick={openShare} loading={isRendering} data-testid="reply-share">
        <Share2 className="size-4" /> Share reply
      </Button>

      {/* Mounted only once used, so the page never carries a second, unused share sheet. */}
      {blob ? (
      <ShareSheet
        open={shareOpen}
        onClose={() => setShareOpen(false)}
        blob={blob}
        filename={`lowkie-reply-${messageId.slice(0, 8)}.png`}
        target={target}
        title="Share this reply"
        description={mode === "link" ? "Post the image, then add your copied link as a link sticker on the 🔗 pill." : "Post the image as it is. Your link is copied if you want to add it."}
        link={link}
        stickerLink={link}
        caption={caption}
        copyLabel="Copy reply + link"
      />
      ) : null}
    </section>
  );
}

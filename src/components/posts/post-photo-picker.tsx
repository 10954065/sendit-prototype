"use client";

import { ImagePlus, RefreshCw, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { decodePhoto, drawScaled, encodeForUpload, PhotoError } from "@/lib/image/photo";
import type { CardPhoto } from "@/lib/story-card/render";

/** Same edge the server keeps, so what you preview is what people see. */
const POST_PHOTO_EDGE = 1350;

export interface PostPhoto {
  card: CardPhoto;
  /** Encoded upload (WebP, or JPEG on older Safari). */
  blob: Blob;
  /** Object URL for thumbnails and style swatches. */
  previewUrl: string;
}

/** Owns the picked photo and its object URL lifecycle. `maxEdge` caps the decoded size. */
export function usePostPhoto(onError: (message: string) => void, maxEdge: number = POST_PHOTO_EDGE) {
  const [photo, setPhoto] = useState<PostPhoto | null>(null);
  const [isPreparing, setIsPreparing] = useState(false);

  useEffect(() => () => {
    if (photo) URL.revokeObjectURL(photo.previewUrl);
  }, [photo]);

  const pick = useCallback(async (file: File) => {
    setIsPreparing(true);
    try {
      const decoded = await decodePhoto(file);
      try {
        const canvas = drawScaled(decoded, maxEdge, "fit");
        const blob = await encodeForUpload(canvas, 0.86);
        setPhoto({
          card: { source: canvas, width: canvas.width, height: canvas.height, key: `${file.name}:${file.size}:${file.lastModified}` },
          blob,
          previewUrl: URL.createObjectURL(blob),
        });
      } finally {
        decoded.release();
      }
    } catch (e) {
      onError(e instanceof PhotoError || e instanceof Error ? e.message : "Couldn't use that photo");
    } finally {
      setIsPreparing(false);
    }
  }, [onError, maxEdge]);

  const clear = useCallback(() => setPhoto(null), []);
  return { photo, isPreparing, pick, clear };
}

type Props = {
  photo: PostPhoto | null;
  isPreparing: boolean;
  onPick: (file: File) => void;
  onClear: () => void;
};

export function PostPhotoPicker({ photo, isPreparing, onPick, onClear }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const openPicker = () => input.current?.click();
  const fileInput = (
    <input
      ref={input}
      type="file"
      accept="image/*"
      className="sr-only"
      data-testid="post-photo-input"
      onChange={(e) => {
        const file = e.target.files?.[0];
        if (file) onPick(file);
        e.target.value = "";
      }}
    />
  );

  if (!photo) {
    return (
      <>
        {fileInput}
        <button
          type="button"
          onClick={openPicker}
          disabled={isPreparing}
          data-testid="post-photo-add"
          className="flex min-h-14 w-full items-center gap-3 rounded-[1.25rem] border-2 border-dashed border-ink/40 bg-bg px-4 py-3 text-left transition-colors hover:border-ink hover:bg-surface-2 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring/60 disabled:opacity-60"
        >
          <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-lime text-[#16121F]"><ImagePlus className="size-5" aria-hidden="true" /></span>
          <span className="min-w-0">
            <span className="block font-bold">{isPreparing ? "Preparing your photo…" : "Add a photo"}</span>
            <span className="block text-xs text-muted">Optional. The style you pick dresses it up.</span>
          </span>
        </button>
      </>
    );
  }

  return (
    <div className="flex items-center gap-3 rounded-[1.25rem] border-2 border-ink bg-bg p-2 pr-3" data-testid="post-photo-selected">
      {fileInput}
      {/* eslint-disable-next-line @next/next/no-img-element -- local object URL preview */}
      <img src={photo.previewUrl} alt="Your post photo" className="size-14 shrink-0 rounded-xl border-2 border-ink object-cover" />
      <p className="min-w-0 flex-1 text-sm font-bold">Photo added<span className="block text-xs font-semibold text-muted">Try the styles below</span></p>
      <Button size="sm" variant="soft" onClick={openPicker} loading={isPreparing} aria-label="Change photo"><RefreshCw className="size-4" /></Button>
      <Button size="sm" variant="ghost" onClick={onClear} aria-label="Remove photo" data-testid="post-photo-remove"><X className="size-4" /></Button>
    </div>
  );
}

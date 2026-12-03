"use client";

import { Link2 } from "lucide-react";
import { useState } from "react";
import { useClientValue } from "@/lib/use-client-value";
import { cn } from "@/lib/utils";

export interface LinkPreviewInfo {
  /** The link's og:image (same image WhatsApp, iMessage, X and Telegram show). */
  image: string;
  title: string;
  description?: string;
  url: string;
}

/**
 * Shows the link exactly the way chat apps will unfurl it (image, site, title), so you
 * see what your friends get before you share.
 */
/** `compact` is a single row (thumbnail + text) for places where space is tight. */
export function LinkPreview({ preview, className, compact = false }: { preview: LinkPreviewInfo; className?: string; compact?: boolean }) {
  const [failed, setFailed] = useState(false);
  const hydrated = useClientValue(() => true, false);
  const host = (() => {
    try {
      return new URL(preview.url).host;
    } catch {
      return preview.url;
    }
  })();
  return (
    <figure className={cn("overflow-hidden rounded-2xl border-2 border-line bg-surface", compact && "flex items-center", className)} data-testid="link-preview">
      {failed ? null : (
        <div className={cn("relative aspect-[1200/630] bg-surface-2", compact ? "w-28 shrink-0 self-stretch" : "w-full")}>
          {/* Client-only: a server-rendered <img> makes React hold the page's streamed content
              until this (server-generated, slow) image loads. The box keeps its size meanwhile. */}
          {hydrated ? (
            // eslint-disable-next-line @next/next/no-img-element -- dynamic same-origin preview image, sized by its box
            <img
              src={preview.image}
              alt=""
              decoding="async"
              className="absolute inset-0 size-full object-cover"
              onError={() => setFailed(true)}
            />
          ) : null}
        </div>
      )}
      <figcaption className={cn("min-w-0 px-3.5 py-2.5", compact && "flex-1")}>
        <span className="flex items-center gap-1 text-[11px] font-bold uppercase tracking-[0.12em] text-muted"><Link2 className="size-3.5" aria-hidden="true" /> {host}</span>
        <span className="mt-0.5 line-clamp-2 block text-sm font-bold">{preview.title}</span>
        {preview.description ? <span className="mt-0.5 line-clamp-1 block text-xs text-muted">{preview.description}</span> : null}
      </figcaption>
    </figure>
  );
}

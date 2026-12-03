"use client";

import { useEffect, useRef, useState } from "react";
import type { PromptCardInput, StoryCardInput } from "@/lib/story-card/render";
import { useNearViewport } from "@/lib/use-near-viewport";
import { cn } from "@/lib/utils";

/** The drawing code is loaded only when a preview is about to show, keeping pages light on phones. */
const loadRender = () => import("@/lib/story-card/render");

function CanvasPreview({ drawKey, draw, label, className }: { drawKey: string; draw: (c: HTMLCanvasElement) => Promise<unknown>; label: string; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const drawRef = useRef(draw);
  // Keep the latest draw function without re-running the debounced draw on every render.
  useEffect(() => {
    drawRef.current = draw;
  });
  const [error, setError] = useState<string | null>(null);
  // Drawing a 1080×1920 canvas is heavy on phones: wait until it is about to scroll into view.
  const near = useNearViewport(ref);
  useEffect(() => {
    if (!near) return;
    let cancelled = false;
    const t = window.setTimeout(() => {
      if (!ref.current) return;
      drawRef.current(ref.current)
        .then(() => !cancelled && setError(null))
        .catch((e: unknown) => !cancelled && setError(e instanceof Error ? e.message : "Preview failed"));
    }, 120);
    return () => {
      cancelled = true;
      window.clearTimeout(t);
    };
  }, [drawKey, near]);
  return (
    <div className={cn("relative mx-auto aspect-[9/16] w-full max-w-[300px] overflow-hidden rounded-[1.75rem] border-2 border-ink bg-surface-2 shadow-pop", className)}>
      <canvas ref={ref} data-testid="story-canvas" width={1080} height={1920} className="h-full w-full" aria-label={label} role="img" />
      {error ? <p role="alert" className="absolute inset-x-3 bottom-3 rounded-xl bg-coral-soft p-2 text-xs font-semibold">{error}</p> : null}
    </div>
  );
}

/** Live, debounced preview of the exact 1080×1920 answer image that gets exported. */
export function StoryCanvas({ input, className }: { input: StoryCardInput; className?: string }) {
  return <CanvasPreview drawKey={JSON.stringify(input)} draw={(c) => loadRender().then((m) => m.renderStoryCard(input, c))} label="Story card preview" className={className} />;
}

/** Live preview of a post card ("confession time 🤫, reply anonymously"). */
export function PromptCanvas({ input, className }: { input: PromptCardInput; className?: string }) {
  return <CanvasPreview drawKey={JSON.stringify({ ...input, photo: input.photo?.key ?? null })} draw={(c) => loadRender().then((m) => m.renderPromptCard(input, c))} label={input.photo ? "Post card preview with your photo" : "Post card preview"} className={className} />;
}

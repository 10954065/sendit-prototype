"use client";

import { X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { useSwipe } from "@/lib/use-swipe";

interface SheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  className?: string;
}

/**
 * Bottom sheet on phones, centered dialog on larger screens. Built on native
 * <dialog> for focus trapping, Esc handling and screen-reader semantics.
 * On phones it slides up, and you can drag the grab bar down to dismiss it.
 */
export function Sheet({ open, onClose, title, description, children, className }: SheetProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const grabber = useRef<HTMLDivElement>(null);
  const [dragY, setDragY] = useState(0);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (open && !el.open) el.showModal();
    if (!open && el.open) el.close();
  }, [open]);

  useSwipe(grabber, {
    axis: "y",
    threshold: 80,
    onMove: (dy) => setDragY(Math.max(0, dy)),
    onSwipe: (dir) => {
      if (dir === "down") onClose();
    },
  });

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => { if (e.target === ref.current) onClose(); }}
      aria-labelledby="sheet-title"
      style={{ transform: dragY ? `translateY(${dragY}px)` : undefined, transition: dragY ? "none" : "transform 220ms cubic-bezier(0.16, 1, 0.3, 1)" }}
      className={cn(
        "sheet-animate m-0 mt-auto max-h-[92dvh] w-full max-w-none overflow-y-auto overscroll-contain rounded-t-[2rem] border-2 border-b-0 border-ink bg-surface p-0 text-ink shadow-pop sm:m-auto sm:max-w-lg sm:rounded-[2rem] sm:border-b-2",
        className,
      )}
    >
      <div ref={grabber} className="sticky top-0 z-10 flex touch-none items-start justify-center bg-surface px-5 pb-2 pt-3 sm:pt-4" data-testid="sheet-grabber">
        <div className="h-1.5 w-12 rounded-full bg-line sm:hidden" aria-hidden="true" />
      </div>
      <div className="px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        <div className="mb-4 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 id="sheet-title" className="text-xl font-extrabold">{title}</h2>
            {description ? <p className="mt-1 text-sm text-muted">{description}</p> : null}
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="-mr-2 inline-flex size-11 shrink-0 items-center justify-center rounded-full hover:bg-ink/5">
            <X className="size-5" />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}

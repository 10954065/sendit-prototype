"use client";

import { X } from "lucide-react";
import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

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
 */
export function Sheet({ open, onClose, title, description, children, className }: SheetProps) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (open && !el.open) el.showModal();
    if (!open && el.open) el.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => { if (e.target === ref.current) onClose(); }}
      aria-labelledby="sheet-title"
      className={cn(
        "m-0 mt-auto max-h-[92dvh] w-full max-w-none overflow-y-auto rounded-t-[2rem] border-2 border-b-0 border-ink bg-surface p-0 text-ink shadow-pop sm:m-auto sm:max-w-lg sm:rounded-[2rem] sm:border-b-2",
        className,
      )}
    >
      <div className="sticky top-0 z-10 flex items-start gap-3 bg-surface px-5 pb-2 pt-4">
        <div className="mx-auto mb-1 h-1.5 w-10 rounded-full bg-line sm:hidden" aria-hidden="true" />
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

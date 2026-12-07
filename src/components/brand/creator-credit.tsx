import { ExternalLink } from "lucide-react";
import { cn } from "@/lib/utils";

export const CREATOR_NAME = "Sunleon Router Enterprise";
export const CREATOR_URL = "https://www.sunleonrouterenterprise.com/";

/**
 * "Created by Sunleon Router Enterprise" credit, linking to the company site. Centred, wraps
 * cleanly on narrow phones, and keeps a 44px tap target.
 */
export function CreatorCredit({ className }: { className?: string }) {
  return (
    <p className={cn("flex justify-center px-2 text-center text-sm text-muted", className)}>
      <a
        href={CREATOR_URL}
        target="_blank"
        rel="noopener noreferrer"
        data-testid="creator-credit"
        className="group inline-flex min-h-11 max-w-full flex-wrap items-center justify-center gap-x-1.5 gap-y-0.5 rounded-full px-3 py-1 hover:text-ink focus-visible:text-ink"
      >
        <span>Created by</span>
        <span className="inline-flex items-center gap-1 font-bold text-ink underline decoration-coral decoration-2 underline-offset-4 group-hover:decoration-ink">
          {CREATOR_NAME}
          <ExternalLink className="size-3.5 shrink-0" aria-hidden="true" />
        </span>
        <span className="sr-only">(opens in a new tab)</span>
      </a>
    </p>
  );
}

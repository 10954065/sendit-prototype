import Link from "next/link";
import { Check, Hourglass, Pin } from "lucide-react";
import type { MessageCategory } from "@/lib/constants";
import { expiryInfo } from "@/lib/expiry";
import { markOpened, wasOpened } from "@/lib/inbox-local";
import { cn, timeAgo } from "@/lib/utils";

export interface InboxItemView {
  id: string;
  body: string;
  createdAt: string;
  readAt: string | null;
  pinnedAt: string | null;
  archivedAt: string | null;
  category: MessageCategory | null;
  sensitive: boolean;
  answerId: string | null;
  answerVisibility: "private" | "public" | null;
  promptId: string | null;
  promptText: string | null;
  /** When it disappears; null = kept because it has a reply. */
  expiresAt: string | null;
}

/** Soft gradients for unread envelopes; all keep dark text readable. */
const UNREAD_BACKGROUNDS = [
  "bg-[linear-gradient(150deg,#FFB199_0%,#FF7A9A_100%)]",
  "bg-[linear-gradient(150deg,#D9F99D_0%,#86E3CE_100%)]",
  "bg-[linear-gradient(150deg,#FFE27A_0%,#FFB463_100%)]",
  "bg-[linear-gradient(150deg,#D4C8FF_0%,#FFB3D9_100%)]",
  "bg-[linear-gradient(150deg,#A5F3E4_0%,#9CC3FF_100%)]",
];

function backgroundFor(id: string): string {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return UNREAD_BACKGROUNDS[h % UNREAD_BACKGROUNDS.length] ?? UNREAD_BACKGROUNDS[0]!;
}

const INK = "#16121F";

/**
 * Envelope illustration drawn entirely inside its 100×84 box (nothing pokes out of
 * the tile). Sealed: flap closed with a heart wax seal. Opened: flap up, letter peeking.
 *
 * No CSS filters on purpose: iOS Safari mis-draws SVGs under `drop-shadow`/`saturate`
 * filters (blank tiles, smeared copies), so the shadow is a shape inside the SVG and the
 * size is fixed with attributes.
 */
function Envelope({ open }: { open: boolean }) {
  return (
    <svg viewBox="0 0 100 84" width="80" height="66" className="block h-[66px] w-[80px] shrink-0" aria-hidden="true" focusable="false">
      {/* Soft offset shadow under the envelope body. */}
      <rect x="6" y={open ? 29 : 21} width="88" height={open ? 52 : 60} rx="10" fill={INK} fillOpacity="0.16" />
      {open ? (
        <>
          <rect x="6" y="26" width="88" height="52" rx="10" fill="#F3E6D6" stroke={INK} strokeWidth="3" />
          <path d="M8 28 L50 5 L92 28" fill="#FFE3CC" stroke={INK} strokeWidth="3" strokeLinejoin="round" />
          <rect x="20" y="12" width="60" height="44" rx="5" fill="#FFFFFF" stroke={INK} strokeWidth="3" />
          <path d="M30 22h40M30 30h30M30 38h36" stroke={INK} strokeOpacity="0.3" strokeWidth="3" strokeLinecap="round" />
          <path d="M6 38 L50 60 L94 38 L94 70 Q94 78 86 78 L14 78 Q6 78 6 70 Z" fill="#FFF6EA" stroke={INK} strokeWidth="3" strokeLinejoin="round" />
        </>
      ) : (
        <>
          <rect x="6" y="18" width="88" height="60" rx="10" fill="#FFF6EA" stroke={INK} strokeWidth="3" />
          <path d="M9 75 L50 49 L91 75" fill="none" stroke={INK} strokeOpacity="0.35" strokeWidth="3" strokeLinejoin="round" />
          <path d="M7 22 L50 54 L93 22" fill="#FFF6EA" stroke={INK} strokeWidth="3" strokeLinejoin="round" />
          <circle cx="50" cy="54" r="12" fill="#FF4D5E" stroke={INK} strokeWidth="3" />
          <path d="M50 60.5 C43.5 56 44 49.5 47.8 49.5 C49 49.5 49.8 50.4 50 51.4 C50.2 50.4 51 49.5 52.2 49.5 C56 49.5 56.5 56 50 60.5 Z" fill="#FFFFFF" />
        </>
      )}
    </svg>
  );
}

/** One inbox message as an envelope tile: no preview of the text, tap to open it. */
export function MessageRow({ item }: { item: InboxItemView }) {
  const unread = !item.readAt && !wasOpened(item.id);
  const status = unread ? "New message" : "Opened";
  const expiry = expiryInfo(item.expiresAt);
  return (
    <Link
      href={`/inbox/${item.id}`}
      onClick={() => markOpened(item.id)}
      data-testid="inbox-item"
      data-unread={unread ? "true" : "false"}
      aria-label={`${status} from someone anonymous, ${timeAgo(item.createdAt)}${item.promptText ? `, reply to your post “${item.promptText}”` : ""}${item.answerId ? ", answered" : ""}${expiry ? `, disappears ${expiry.long}` : ""}. Tap to open.`}
      className={cn(
        "group flex h-full min-h-[176px] flex-col rounded-[1.75rem] border-2 p-3 transition-transform duration-150 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring/60",
        unread ? cn("border-ink text-[#16121F] shadow-pop", backgroundFor(item.id)) : "border-line bg-surface text-ink hover:border-ink/30",
      )}
    >
      <span className="flex h-6 items-center justify-between gap-1">
        <span className="flex items-center gap-1">
          {item.pinnedAt ? (
            <span className="inline-flex size-6 items-center justify-center rounded-full bg-ink text-bg" title="Pinned"><Pin className="size-3" aria-hidden="true" /></span>
          ) : null}
          {item.answerId ? (
            <span className="inline-flex size-6 items-center justify-center rounded-full bg-success text-white" title="Answered"><Check className="size-3.5" aria-hidden="true" /></span>
          ) : null}
        </span>
        {unread ? <span className="rounded-full bg-[#16121F] px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#FFF6EA]">New</span> : null}
      </span>

      <span className={cn("flex flex-1 items-center justify-center py-1", unread ? "motion-safe:animate-wiggle" : "opacity-70")}>
        <Envelope open={!unread} />
      </span>

      <span className="block text-center">
        <span className="block font-display text-[15px] font-extrabold leading-tight">{status}</span>
        <time dateTime={item.createdAt} className={cn("mt-0.5 block text-xs font-semibold", unread ? "text-[#16121F]/65" : "text-muted")} suppressHydrationWarning>{timeAgo(item.createdAt)}</time>
        {expiry ? (
          <span
            data-testid="inbox-item-expiry"
            data-soon={expiry.soon ? "true" : "false"}
            className={cn(
              "mt-1.5 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-extrabold",
              expiry.soon ? "bg-[#C9222B] text-white" : unread ? "bg-[#16121F]/10 text-[#16121F]" : "bg-surface-2 text-muted",
            )}
            suppressHydrationWarning
          >
            <Hourglass className="size-3" aria-hidden="true" />
            {expiry.short}
          </span>
        ) : null}
        {/* Same slot on every tile (filled or not) so envelopes line up across a row. */}
        {item.promptText ? (
          <span
            className={cn("mt-2 block h-6 truncate rounded-full px-2.5 py-1 text-[11px] font-bold leading-4", unread ? "bg-white/55 text-[#16121F]" : "bg-surface-2 text-ink")}
            data-testid="inbox-item-post"
          >
            ↪ {item.promptText}
          </span>
        ) : (
          <span className="mt-2 block h-6" aria-hidden="true" />
        )}
      </span>
    </Link>
  );
}

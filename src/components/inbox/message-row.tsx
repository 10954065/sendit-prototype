import Link from "next/link";
import { Check, Pin } from "lucide-react";
import type { MessageCategory } from "@/lib/constants";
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
}

const CATEGORY_EMOJI: Record<MessageCategory, string> = {
  question: "❓", compliment: "💖", confession: "🤫", crush: "😳", feedback: "💬", joke: "😂", other: "✨",
};

const TILE_COLORS = ["bg-coral", "bg-lime", "bg-[#FFD23F]", "bg-[#B9A6FF]", "bg-[#7EE0D2]", "bg-[#FF9EC4]"];

function tileColor(id: string): string {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h + id.charCodeAt(i)) % 997;
  return TILE_COLORS[h % TILE_COLORS.length] ?? "bg-coral";
}

/** Sealed (unread) or opened envelope. The message itself only shows once you open it. */
function Envelope({ open, seal }: { open: boolean; seal: string }) {
  return (
    <span className="relative inline-block h-[58px] w-[78px]" aria-hidden="true">
      <svg viewBox="0 0 78 58" className="absolute inset-0 size-full overflow-visible">
        {open ? (
          <>
            <path d="M4 22 L39 2 L74 22" fill="#FFE3CC" stroke="#16121F" strokeWidth="3" strokeLinejoin="round" />
            <g transform="rotate(-6 39 20)">
              <rect x="15" y="-8" width="48" height="40" rx="5" fill="#FFFFFF" stroke="#16121F" strokeWidth="3" />
              <path d="M23 2h32M23 10h24M23 18h28" stroke="#16121F" strokeOpacity=".35" strokeWidth="3" strokeLinecap="round" />
            </g>
          </>
        ) : null}
        <rect x="3" y="20" width="72" height="36" rx="7" fill="#FFF6EA" stroke="#16121F" strokeWidth="3" />
        <path d="M5 54 L39 32 L73 54" fill="none" stroke="#16121F" strokeWidth="3" strokeLinejoin="round" />
        {open ? null : <path d="M4 22 L39 44 L74 22" fill="#FFF6EA" stroke="#16121F" strokeWidth="3" strokeLinejoin="round" />}
      </svg>
      {open ? null : (
        <span className="absolute left-1/2 top-[36px] inline-flex size-7 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-ink bg-coral text-sm leading-none shadow-sm">
          {seal}
        </span>
      )}
    </span>
  );
}

/** One inbox message as a cute envelope tile: no preview of the text, tap to open it. */
export function MessageRow({ item }: { item: InboxItemView }) {
  const unread = !item.readAt;
  const seal = item.sensitive ? "🙈" : item.category ? CATEGORY_EMOJI[item.category] : "💌";
  const status = unread ? "New message" : "Opened";
  return (
    <Link
      href={`/inbox/${item.id}`}
      data-testid="inbox-item"
      data-unread={unread ? "true" : "false"}
      aria-label={`${status} from someone anonymous, ${timeAgo(item.createdAt)}${item.promptText ? `, reply to your post “${item.promptText}”` : ""}. Tap to open.`}
      className={cn(
        "group relative flex aspect-square flex-col items-center justify-center gap-2 overflow-hidden rounded-[1.75rem] border-2 p-3 text-center transition-transform duration-150 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring/60",
        unread ? cn("border-ink text-[#16121F] shadow-pop", tileColor(item.id)) : "border-line bg-surface text-ink hover:border-ink/40",
      )}
    >
      <span className="absolute left-2.5 top-2.5 flex gap-1">
        {item.pinnedAt ? <span className="inline-flex size-6 items-center justify-center rounded-full bg-ink text-bg"><Pin className="size-3" aria-hidden="true" /></span> : null}
        {item.answerId ? <span className="inline-flex size-6 items-center justify-center rounded-full bg-success text-white"><Check className="size-3.5" aria-hidden="true" /></span> : null}
      </span>
      {unread ? <span className="absolute right-3 top-3 size-3 rounded-full border-2 border-ink bg-coral" aria-hidden="true" /> : null}
      <span className={unread ? "motion-safe:animate-wiggle" : "opacity-80"}>
        <Envelope open={!unread} seal={seal} />
      </span>
      <span className="block text-sm font-extrabold leading-tight">{status}</span>
      <time dateTime={item.createdAt} className={cn("block text-xs font-semibold", unread ? "text-[#16121F]/70" : "text-muted")}>{timeAgo(item.createdAt)}</time>
      {item.promptText ? (
        <span className="absolute inset-x-2 bottom-2 truncate rounded-full bg-[#16121F]/10 px-2 py-0.5 text-[11px] font-bold" data-testid="inbox-item-post">↪ {item.promptText}</span>
      ) : null}
    </Link>
  );
}

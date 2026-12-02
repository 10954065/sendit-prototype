import Link from "next/link";
import { Pin, Reply, ShieldAlert } from "lucide-react";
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

const TILE_COLORS = ["bg-coral", "bg-lime", "bg-[#FFD23F]", "bg-[#B9A6FF]", "bg-[#7EE0D2]"];

function tile(id: string): string {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h + id.charCodeAt(i)) % 997;
  return TILE_COLORS[h % TILE_COLORS.length] ?? "bg-coral";
}

export function MessageRow({ item }: { item: InboxItemView }) {
  const unread = !item.readAt;
  return (
    <Link
      href={`/inbox/${item.id}`}
      data-testid="inbox-item"
      className={cn(
        "group flex items-start gap-3 rounded-[1.5rem] border-2 p-3.5 transition-colors",
        unread ? "border-ink bg-surface shadow-pop" : "border-line bg-surface/70 hover:border-ink/30",
      )}
    >
      <span className={cn("relative inline-flex size-12 shrink-0 items-center justify-center rounded-2xl border-2 border-ink text-xl", tile(item.id))} aria-hidden="true">
        {item.sensitive ? "🙈" : item.category ? CATEGORY_EMOJI[item.category] : "💌"}
        {unread ? <span className="absolute -right-1 -top-1 size-3.5 rounded-full border-2 border-bg bg-coral" /> : null}
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2 text-xs font-bold text-muted">
          <span>{unread ? <span className="text-coral-strong">New message</span> : "Anonymous"}</span>
          <span aria-hidden="true">·</span>
          <time dateTime={item.createdAt}>{timeAgo(item.createdAt)}</time>
          {item.pinnedAt ? <Pin className="size-3.5" aria-label="Pinned" /> : null}
        </span>
        {item.promptText ? (
          <span className="mt-0.5 block overflow-hidden text-ellipsis whitespace-nowrap text-xs font-bold text-violet" data-testid="inbox-item-post">↪ Reply to “{item.promptText}”</span>
        ) : null}
        {item.sensitive ? (
          <span className="mt-0.5 flex items-center gap-1.5 font-semibold text-muted">
            <ShieldAlert className="size-4 shrink-0" aria-hidden="true" /> Possibly sensitive — tap to view
          </span>
        ) : (
          <span className={cn("mt-0.5 line-clamp-2 break-words text-[15px]", unread ? "font-bold" : "font-medium")}>{item.body}</span>
        )}
        {item.answerId ? (
          <span className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-lime-soft px-2 py-0.5 text-xs font-bold">
            <Reply className="size-3" aria-hidden="true" /> Answered{item.answerVisibility === "public" ? " · public" : ""}
          </span>
        ) : null}
      </span>
    </Link>
  );
}

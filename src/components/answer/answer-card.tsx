import Link from "next/link";
import { Avatar } from "@/components/ui/avatar";
import { getStoryTheme } from "@/lib/story-card/themes";
import { cn, timeAgo } from "@/lib/utils";
import { Reactions } from "./reactions";

export interface AnswerCardData {
  id: string;
  question: string;
  body: string;
  theme: string;
  publishedAt: string;
  author: { username: string; displayName: string; avatarUrl: string | null };
  reactions: Record<"love" | "laugh" | "fire" | "wow", number>;
  viewerReaction: string | null;
}

/** HTML rendition of a story card (accessible + indexable); the PNG export uses the canvas renderer. */
export function AnswerCard({ answer, signedIn, large = false }: { answer: AnswerCardData; signedIn: boolean; large?: boolean }) {
  const theme = getStoryTheme(answer.theme);
  return (
    <article className="overflow-hidden rounded-[2rem] border-2 border-ink bg-surface shadow-pop" data-testid="answer-card">
      <div className={cn("relative px-5 pb-6 pt-5", large && "px-6 pb-10 pt-8")} style={{ background: theme.swatch }}>
        <div className="rounded-[1.25rem] p-4" style={{ background: theme.card.fill, color: theme.card.text }}>
          <p className="text-[11px] font-extrabold uppercase tracking-[0.14em]" style={{ color: theme.card.label }}>Anonymous message</p>
          <p className={cn("mt-1 whitespace-pre-wrap break-words font-semibold", large ? "text-xl" : "text-base")}>{answer.question}</p>
        </div>
        <p className={cn("mt-5 whitespace-pre-wrap break-words text-center font-display font-extrabold leading-tight", large ? "text-3xl sm:text-4xl" : "text-2xl")} style={{ color: theme.answer.text }}>
          {answer.body}
        </p>
      </div>
      <div className="flex items-center gap-3 border-t-2 border-ink p-3">
        <Link href={`/u/${answer.author.username}`} className="flex min-w-0 flex-1 items-center gap-2">
          <Avatar src={answer.author.avatarUrl} name={answer.author.displayName} size={36} />
          <span className="min-w-0">
            <span className="block overflow-hidden text-ellipsis whitespace-nowrap text-sm font-bold">@{answer.author.username}</span>
            <span className="block text-xs text-muted">{timeAgo(answer.publishedAt)}</span>
          </span>
        </Link>
        {!large ? <Link href={`/answers/${answer.id}`} className="shrink-0 rounded-full px-3 py-2 text-sm font-bold hover:bg-ink/5">Open</Link> : null}
      </div>
      <div className="border-t-2 border-line px-3 py-2">
        <Reactions answerId={answer.id} initial={answer.reactions} initialMine={answer.viewerReaction} signedIn={signedIn} />
      </div>
    </article>
  );
}

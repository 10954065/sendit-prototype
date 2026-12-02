"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/api-client";
import { haptic } from "@/lib/share";
import { cn } from "@/lib/utils";

const KINDS = [
  { kind: "love", emoji: "💖", label: "Love" },
  { kind: "laugh", emoji: "😂", label: "Laugh" },
  { kind: "fire", emoji: "🔥", label: "Fire" },
  { kind: "wow", emoji: "😮", label: "Wow" },
] as const;
type Kind = (typeof KINDS)[number]["kind"];

export function Reactions({ answerId, initial, initialMine, signedIn }: { answerId: string; initial: Record<Kind, number>; initialMine: string | null; signedIn: boolean }) {
  const router = useRouter();
  const [counts, setCounts] = useState(initial);
  const [mine, setMine] = useState<Kind | null>((initialMine as Kind | null) ?? null);

  async function toggle(kind: Kind) {
    if (!signedIn) {
      router.push(`/login?next=${encodeURIComponent(`/answers/${answerId}`)}`);
      return;
    }
    const prev = { counts, mine };
    const next = { ...counts };
    if (mine) next[mine] = Math.max(0, next[mine] - 1);
    const removing = mine === kind;
    if (!removing) next[kind] += 1;
    setCounts(next);
    setMine(removing ? null : kind);
    haptic(8);
    const res = removing
      ? await api(`/api/answers/${answerId}/reactions`, { method: "DELETE" })
      : await api(`/api/answers/${answerId}/reactions`, { method: "PUT", json: { kind } });
    if (!res.ok) {
      setCounts(prev.counts);
      setMine(prev.mine);
    }
  }

  return (
    <div className="flex flex-wrap gap-1.5" role="group" aria-label="Reactions">
      {KINDS.map(({ kind, emoji, label }) => (
        <button
          key={kind}
          type="button"
          aria-pressed={mine === kind}
          aria-label={`${label} (${counts[kind]})`}
          onClick={() => void toggle(kind)}
          className={cn("inline-flex h-10 min-w-12 items-center justify-center gap-1 rounded-full border-2 px-3 text-sm font-bold transition-colors", mine === kind ? "border-ink bg-lime text-[#16121F]" : "border-line hover:border-ink/40")}
        >
          <span aria-hidden="true">{emoji}</span>
          <span className="tabular-nums">{counts[kind]}</span>
        </button>
      ))}
    </div>
  );
}

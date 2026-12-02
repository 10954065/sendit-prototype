"use client";

import { Copy, Sparkles, Wand2 } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/card";
import { useToast } from "@/components/ui/toast";
import { api } from "@/lib/api-client";
import { AI_QUESTION_CATEGORIES, type AiQuestionCategory } from "@/lib/constants";
import { copyText, trackShare } from "@/lib/share";
import { sendLink } from "@/lib/utils";

interface AiResult {
  items: string[];
  source: "ai" | "curated";
  notice?: string;
}

/** AI question generator + conversation starters. Suggestions are only applied when the user taps. */
export function QuestionStudio({ username, onPick }: { username: string; /** When set, ideas get a "Post this" action. */ onPick?: (text: string) => void }) {
  const toast = useToast();
  const [mode, setMode] = useState<"questions" | "starters">("questions");
  const [category, setCategory] = useState<AiQuestionCategory>("friendship");
  const [result, setResult] = useState<AiResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function generate() {
    setLoading(true);
    setError(null);
    const res = mode === "questions"
      ? await api<AiResult>("/api/ai/questions", { method: "POST", json: { category } })
      : await api<AiResult>("/api/ai/starters", { method: "POST" });
    setLoading(false);
    if (!res.ok || !res.data) return setError(res.error?.message ?? "Couldn't generate ideas right now.");
    setResult(res.data);
  }

  async function applyAsPrompt(text: string) {
    const res = await api("/api/profile", { method: "PATCH", json: { prompt: text.slice(0, 120) } });
    toast.show(res.ok ? "Set as your send-page prompt ✨" : res.error?.message ?? "Couldn't save", { tone: res.ok ? "success" : "error" });
  }

  async function copyWithLink(text: string) {
    const ok = await copyText(`${text}\n${sendLink(username)}?src=prompt`);
    if (ok) trackShare({ target: "link", channel: "copy_link" });
    toast.show(ok ? "Copied with your link — paste it in your story" : "Couldn't copy", { tone: ok ? "success" : "error" });
  }

  return (
    <section aria-labelledby="studio-title" className="rounded-[2rem] border-2 border-ink bg-surface p-5 shadow-pop">
      <div className="flex items-center gap-2">
        <span className="inline-flex size-9 items-center justify-center rounded-full bg-violet text-white"><Sparkles className="size-5" aria-hidden="true" /></span>
        <h2 id="studio-title" className="font-display text-xl font-extrabold">Need something to post?</h2>
      </div>
      <p className="mt-1 text-sm text-muted">Get fresh questions and prompts to share with your link.</p>
      <div className="mt-4 inline-flex rounded-full border-2 border-line p-1" role="tablist" aria-label="Idea type">
        {(["questions", "starters"] as const).map((m) => (
          <button key={m} role="tab" aria-selected={mode === m} type="button" onClick={() => { setMode(m); setResult(null); }} className={`h-9 rounded-full px-4 text-sm font-bold ${mode === m ? "bg-ink text-bg" : ""}`}>
            {m === "questions" ? "Questions" : "Story prompts"}
          </button>
        ))}
      </div>
      {mode === "questions" ? (
        <div className="scrollbar-none -mx-5 mt-4 flex gap-2 overflow-x-auto px-5 pb-1" role="group" aria-label="Category">
          {AI_QUESTION_CATEGORIES.map((c) => (
            <Chip key={c.value} active={category === c.value} onClick={() => setCategory(c.value)}>
              <span aria-hidden="true">{c.emoji}</span> {c.label}
            </Chip>
          ))}
        </div>
      ) : null}
      <Button className="mt-4" variant="dark" onClick={generate} loading={loading} data-testid="ai-generate">
        <Wand2 className="size-4" /> {result ? "Generate more" : "Generate ideas"}
      </Button>
      {error ? <p role="alert" className="mt-3 text-sm font-semibold text-danger">{error}</p> : null}
      {result ? (
        <div className="mt-4" aria-live="polite">
          <p className="mb-2 text-xs font-extrabold uppercase tracking-wider text-muted">
            {result.source === "ai" ? "✨ AI suggestions — edit before posting" : "Lowkie picks"}
          </p>
          {result.notice ? <p className="mb-2 text-sm text-muted">{result.notice}</p> : null}
          <ul className="space-y-2" data-testid="ai-results">
            {result.items.map((q) => (
              <li key={q} className="rounded-2xl bg-surface-2 p-3">
                <p className="font-semibold">{q}</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {onPick ? (
                    <Button size="sm" variant="primary" onClick={() => onPick(q)} data-testid="ai-post-this">Post this</Button>
                  ) : (
                    <Button size="sm" variant="soft" className="bg-surface" onClick={() => applyAsPrompt(q)}>Use as my prompt</Button>
                  )}
                  <Button size="sm" variant="ghost" onClick={() => copyWithLink(q)}><Copy className="size-4" /> Copy + link</Button>
                </div>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}

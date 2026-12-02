"use client";

import { Copy, Dices, Lightbulb, Wand2, X } from "lucide-react";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/card";
import { useToast } from "@/components/ui/toast";
import { api } from "@/lib/api-client";
import { AI_QUESTION_CATEGORIES, type AiQuestionCategory } from "@/lib/constants";
import { generateIdeas, ideaKey, IdeaTopicError, MAX_TOPIC_LENGTH, surpriseTopic, type IdeaMode } from "@/lib/ideas/engine";
import { copyText, trackShare } from "@/lib/share";
import { sendLink } from "@/lib/utils";

interface Ideas {
  items: string[];
  /** What the ideas are about, for the heading. */
  about: string;
}

/**
 * Idea generator for posts and story prompts. Runs entirely on the device (no AI, no
 * network): type any topic or pick a vibe, get fresh ideas every tap. Ideas are only
 * used when the user taps one.
 */
export function QuestionStudio({ username, onPick }: { username: string; /** When set, ideas get a "Post this" action. */ onPick?: (text: string) => void }) {
  const toast = useToast();
  const [mode, setMode] = useState<IdeaMode>("questions");
  const [category, setCategory] = useState<AiQuestionCategory>("friendship");
  const [topic, setTopic] = useState("");
  const [ideas, setIdeas] = useState<Ideas | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [round, setRound] = useState(0);
  const seen = useRef(new Set<string>());

  function run(overrides: { topic?: string; category?: AiQuestionCategory; mode?: IdeaMode } = {}) {
    const m = overrides.mode ?? mode;
    const t = (overrides.topic ?? topic).trim();
    const c = overrides.category ?? category;
    try {
      const r = generateIdeas({ mode: m, topic: m === "questions" ? t : undefined, category: c, seen: seen.current });
      r.items.forEach((i) => seen.current.add(ideaKey(i)));
      const label = AI_QUESTION_CATEGORIES.find((x) => x.value === c)?.label ?? "you";
      setIdeas({ items: r.items, about: m === "starters" ? "your story" : r.topic ?? label });
      setError(null);
      setRound((n) => n + 1);
    } catch (e) {
      setError(e instanceof IdeaTopicError ? e.message : "Couldn't come up with ideas. Try another topic.");
    }
  }

  function chooseCategory(value: AiQuestionCategory) {
    setCategory(value);
    setTopic("");
    run({ category: value, topic: "" });
  }

  function surprise() {
    const t = surpriseTopic();
    setTopic(t);
    run({ topic: t });
  }

  function switchMode(m: IdeaMode) {
    setMode(m);
    setIdeas(null);
    setError(null);
  }

  async function applyAsPrompt(text: string) {
    const res = await api("/api/profile", { method: "PATCH", json: { prompt: text.slice(0, 120) } });
    toast.show(res.ok ? "Set as your send-page prompt ✨" : res.error?.message ?? "Couldn't save", { tone: res.ok ? "success" : "error" });
  }

  async function copyWithLink(text: string) {
    const ok = await copyText(`${text}\n${sendLink(username)}?src=prompt`);
    if (ok) trackShare({ target: "link", channel: "copy_link" });
    toast.show(ok ? "Copied with your link. Paste it in your story!" : "Couldn't copy", { tone: ok ? "success" : "error" });
  }

  return (
    <section aria-labelledby="studio-title" className="rounded-[2rem] border-2 border-ink bg-surface p-5 shadow-pop">
      <div className="flex items-center gap-2">
        <span className="inline-flex size-9 items-center justify-center rounded-full bg-violet text-white"><Lightbulb className="size-5" aria-hidden="true" /></span>
        <h2 id="studio-title" className="font-display text-xl font-extrabold">Need something to post?</h2>
      </div>
      <p className="mt-1 text-sm text-muted">Type any topic or pick a vibe. Fresh ideas every tap.</p>

      <div className="mt-4 inline-flex rounded-full border-2 border-line p-1" role="tablist" aria-label="Idea type">
        {(["questions", "starters"] as const).map((m) => (
          <button key={m} role="tab" aria-selected={mode === m} type="button" onClick={() => switchMode(m)} className={`h-11 rounded-full px-4 text-sm font-bold ${mode === m ? "bg-ink text-bg" : ""}`}>
            {m === "questions" ? "Questions" : "Story prompts"}
          </button>
        ))}
      </div>

      {mode === "questions" ? (
        <>
          <form
            className="mt-4 flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              run();
            }}
          >
            <div className="relative min-w-0 flex-1">
              <label htmlFor="idea-topic" className="sr-only">Topic</label>
              <input
                id="idea-topic"
                data-testid="idea-topic"
                value={topic}
                onChange={(e) => setTopic(e.target.value.slice(0, 60))}
                maxLength={60}
                enterKeyHint="go"
                autoComplete="off"
                placeholder="Any topic: football, exams, my new haircut…"
                className="h-12 w-full rounded-full border-2 border-line bg-bg pl-4 pr-10 text-[15px] font-semibold focus:border-ink focus:outline-none"
              />
              {topic ? (
                <button type="button" onClick={() => setTopic("")} aria-label="Clear topic" className="absolute right-1 top-1/2 inline-flex size-10 -translate-y-1/2 items-center justify-center rounded-full text-muted">
                  <X className="size-4" />
                </button>
              ) : null}
            </div>
            <Button type="button" variant="soft" onClick={surprise} aria-label="Surprise me with a topic" data-testid="idea-surprise" className="shrink-0">
              <Dices className="size-5" /> <span className="hidden min-[400px]:inline">Surprise</span>
            </Button>
          </form>
          <p className="mt-1 px-2 text-xs text-muted">Up to {MAX_TOPIC_LENGTH} characters. Or pick a vibe:</p>
          <div className="scrollbar-none -mx-5 mt-2 flex gap-2 overflow-x-auto px-5 pb-1" role="group" aria-label="Category">
            {AI_QUESTION_CATEGORIES.map((c) => (
              <Chip key={c.value} active={!topic.trim() && category === c.value} onClick={() => chooseCategory(c.value)}>
                <span aria-hidden="true">{c.emoji}</span> {c.label}
              </Chip>
            ))}
          </div>
        </>
      ) : null}

      <Button className="mt-4" variant="dark" onClick={() => run()} data-testid="ai-generate">
        <Wand2 className="size-4" /> {ideas ? "More ideas" : "Generate ideas"}
      </Button>
      {error ? <p role="alert" className="mt-3 text-sm font-semibold text-danger" data-testid="idea-error">{error}</p> : null}

      {ideas ? (
        <div className="mt-4" aria-live="polite">
          <p className="mb-2 text-xs font-extrabold uppercase tracking-wider text-muted" data-testid="idea-heading">
            Ideas about {ideas.about}
          </p>
          <ul key={round} className="space-y-2" data-testid="ai-results">
            {ideas.items.map((q, i) => (
              <li key={q} className="animate-slide-in-left rounded-2xl bg-surface-2 p-3" style={{ animationDelay: `${i * 40}ms`, animationFillMode: "both" }}>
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

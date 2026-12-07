"use client";

import { Globe, Link2, Lock, MessageSquareQuote, Sparkles, Wand2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/components/ui/toast";
import { api } from "@/lib/api-client";
import { AI_REPLY_STYLES, LIMITS, type AiReplyStyle } from "@/lib/constants";
import { haptic } from "@/lib/share";
import { STORY_THEME_IDS, type StoryThemeId } from "@/lib/story-card/themes";
import { cn, publicAppUrl } from "@/lib/utils";
import { ShareSheet } from "./share-sheet";
import { ThemePicker } from "./theme-picker";
import { StoryCanvas } from "./story-canvas";

function clipText(s: string, n: number): string {
  return s.length > n ? `${s.slice(0, n - 1)}…` : s;
}

interface AnswerStudioProps {
  messageId: string;
  question: string;
  username: string;
  existing: { id: string; body: string; theme: string; showCta: boolean; visibility: "private" | "public"; aiAssisted: boolean } | null;
  canPublish: boolean;
  /**
   * The post this message replied to. When set, the story shows the whole conversation
   * (post → their reply → your answer) and sharing works like reply sharing: with the
   * conversation link or without any link. These answers stay off your profile.
   */
  post?: string | null;
  /** This message's public link code, if it's already shared (/r/[code]). */
  sharedCode?: string | null;
  /** e.g. https://lowkie.link, for building the conversation link. */
  appOrigin?: string;
}

type ShareMode = "link" | "reply";

export function AnswerStudio({ messageId, question, username, existing, canPublish, post = null, sharedCode = null, appOrigin = "" }: AnswerStudioProps) {
  const conversation = Boolean(post);
  const router = useRouter();
  const toast = useToast();
  const [body, setBody] = useState(existing?.body ?? "");
  const [theme, setTheme] = useState<StoryThemeId>((STORY_THEME_IDS as readonly string[]).includes(existing?.theme ?? "") ? (existing?.theme as StoryThemeId) : "gradient");
  const [showCta, setShowCta] = useState(existing?.showCta ?? true);
  const [visibility, setVisibility] = useState<"private" | "public">(existing?.visibility ?? "private");
  const [aiAssisted, setAiAssisted] = useState(existing?.aiAssisted ?? false);
  const [style, setStyle] = useState<AiReplyStyle>("witty");
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [blob, setBlob] = useState<Blob | null>(null);
  const [answerId, setAnswerId] = useState<string | null>(existing?.id ?? null);
  const [mode, setMode] = useState<ShareMode>("link");
  const [publicCode, setPublicCode] = useState<string | null>(sharedCode);
  // Conversations follow the share mode and never go on the profile.
  const cta = conversation ? mode === "link" : showCta;
  const audience = conversation ? "private" : visibility;

  /** The conversation link (/r/[code]) with your answer on it. Same link every time. */
  async function conversationLink(): Promise<string | null> {
    const res = await api<{ code: string }>(`/api/inbox/${messageId}/share`, { method: "POST", json: { withAnswer: true } });
    if (!res.ok || !res.data) {
      toast.show(res.error?.message ?? "Couldn't make a link for this conversation. Try again.", { tone: "error" });
      return null;
    }
    setPublicCode(res.data.code);
    return res.data.code;
  }

  async function suggest() {
    setAiLoading(true);
    setAiError(null);
    const res = await api<{ suggestions: string[] }>("/api/ai/reply", { method: "POST", json: { messageId, style, draft: body.trim() || undefined } });
    setAiLoading(false);
    if (!res.ok || !res.data) return setAiError(res.error?.message ?? "AI suggestions are unavailable right now.");
    setSuggestions(res.data.suggestions);
  }

  function applySuggestion(s: string) {
    setBody(s.slice(0, LIMITS.answerMax));
    setAiAssisted(true);
    haptic();
  }

  async function saveAndCreate() {
    const text = body.trim();
    if (!text) return toast.show("Write your answer first", { tone: "error" });
    setSaving(true);
    const res = await api<{ id: string }>("/api/answers", { method: "POST", json: { messageId, body: text, theme, showCta: cta, visibility: audience, aiAssisted } });
    if (!res.ok || !res.data) {
      setSaving(false);
      return toast.show(res.error?.message ?? "Couldn't save your answer", { tone: "error" });
    }
    setAnswerId(res.data.id);
    try {
      // The link (a server call) and the image don't depend on each other: make both at once.
      const linkReady = conversation && mode === "link" ? conversationLink() : Promise.resolve("none");
      const image = (async () => {
        // Loaded on demand so the message page opens without the drawing code.
        const { canvasToBlob, renderStoryCard } = await import("@/lib/story-card/render");
        return canvasToBlob(await renderStoryCard({ context: post, question, answer: text, themeId: theme, showCta: cta }));
      })();
      const [code, out] = await Promise.all([linkReady, image]);
      if (code) {
        setBlob(out);
        setShareOpen(true);
      }
    } catch (e) {
      toast.show(e instanceof Error ? e.message : "Couldn't create the image", { tone: "error" });
    } finally {
      setSaving(false);
    }
    router.refresh();
  }

  return (
    <section aria-labelledby="studio-heading" className="space-y-5" id="answer">
      <h2 id="studio-heading" className="font-display text-2xl font-extrabold">Your answer</h2>
      {conversation ? <p className="-mt-3 text-sm text-muted">Answer it here, then share the whole conversation: your post, their reply and your answer.</p> : null}
      <div>
        <label htmlFor="answer-body" className="sr-only">Your answer</label>
        <textarea
          id="answer-body"
          data-testid="answer-input"
          value={body}
          onChange={(e) => setBody(e.target.value)}
          maxLength={LIMITS.answerMax}
          rows={4}
          placeholder="Say it loud…"
          className="w-full resize-none rounded-[1.5rem] border-2 border-ink bg-surface p-4 text-lg font-semibold leading-snug focus:outline-none"
        />
        <div className="mt-1 flex justify-between text-xs text-muted">
          <span>{aiAssisted ? "✨ Includes AI help. Make it yours!" : " "}</span>
          <span>{body.length}/{LIMITS.answerMax}</span>
        </div>
      </div>

      <div className="rounded-[1.5rem] border-2 border-line bg-surface p-4">
        <div className="flex items-center gap-2 font-bold"><Sparkles className="size-4 text-violet" aria-hidden="true" /> Reply assistant</div>
        <div className="scrollbar-none -mx-4 mt-3 flex gap-2 overflow-x-auto px-4 pb-1" role="group" aria-label="Reply style">
          {AI_REPLY_STYLES.map((s) => (
            <Chip key={s.value} active={style === s.value} onClick={() => setStyle(s.value)}>{s.label}</Chip>
          ))}
        </div>
        <Button className="mt-3" size="sm" variant="dark" onClick={suggest} loading={aiLoading} data-testid="ai-suggest">
          <Wand2 className="size-4" /> {suggestions.length ? "More ideas" : "Suggest replies"}
        </Button>
        {aiError ? <p role="alert" className="mt-2 text-sm font-semibold text-danger">{aiError}</p> : null}
        {suggestions.length ? (
          <ul className="mt-3 space-y-2" data-testid="ai-suggestions" aria-live="polite">
            {suggestions.map((s) => (
              <li key={s}>
                <button type="button" onClick={() => applySuggestion(s)} className="w-full rounded-2xl bg-surface-2 p-3 text-left text-[15px] font-medium hover:bg-surface-3">
                  {s}
                  <span className="mt-1 block text-xs font-bold text-coral-strong">Tap to use · you can edit it</span>
                </button>
              </li>
            ))}
          </ul>
        ) : null}
      </div>

      <div>
        <h3 className="mb-2 font-bold">Story theme</h3>
        <ThemePicker value={theme} onChange={setTheme} />
      </div>

      <StoryCanvas input={{ context: post, question, answer: body.trim() || "Your answer goes here…", themeId: theme, showCta: cta }} />

      {conversation ? (
        <div>
          <div className="grid grid-cols-2 gap-1 rounded-full border-2 border-line p-1" role="radiogroup" aria-label="What to share">
            {([
              { value: "link", label: "Attach link", icon: Link2 },
              { value: "reply", label: "Reply only", icon: MessageSquareQuote },
            ] as const).map(({ value, label, icon: Icon }) => (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={mode === value}
                onClick={() => setMode(value)}
                data-testid={`answer-mode-${value}`}
                className={cn("inline-flex h-11 items-center justify-center gap-1.5 rounded-full text-sm font-bold", mode === value ? "bg-ink text-bg" : "")}
              >
                <Icon className="size-4" aria-hidden="true" /> {label}
              </button>
            ))}
          </div>
          <p className="mt-2 px-1 text-xs text-muted">
            {mode === "link"
              ? "Anyone who taps the link sees your post, their reply and your answer, and can reply to your post too. It won't show on your profile."
              : "Just the card, no link anywhere. Only people who see your story will see it."}
          </p>
        </div>
      ) : (
      <div className="rounded-[1.5rem] border-2 border-line bg-surface px-4 py-2">
        <Switch checked={showCta} onChange={setShowCta} label="Add my link pill" description="A small “Lowkie” link pill under your answer, ready for your link sticker" />
        <div className="border-t-2 border-line py-3">
          <p className="mb-2 font-semibold">Who can see this answer?</p>
          <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Visibility">
            <button type="button" role="radio" aria-checked={visibility === "private"} onClick={() => setVisibility("private")} className={cn("flex min-h-14 items-center gap-2 rounded-2xl border-2 px-3 text-left text-sm font-bold", visibility === "private" ? "border-ink bg-ink text-bg" : "border-line")}>
              <Lock className="size-4 shrink-0" /> Only on my story
            </button>
            <button type="button" role="radio" aria-checked={visibility === "public"} disabled={!canPublish} onClick={() => setVisibility("public")} className={cn("flex min-h-14 items-center gap-2 rounded-2xl border-2 px-3 text-left text-sm font-bold disabled:opacity-50", visibility === "public" ? "border-ink bg-ink text-bg" : "border-line")}>
              <Globe className="size-4 shrink-0" /> Public on profile & Discover
            </button>
          </div>
        </div>
      </div>
      )}

      <Button size="lg" block onClick={saveAndCreate} loading={saving} data-testid="create-story">
        {conversation ? (answerId ? "Update & share conversation" : "Answer & share conversation") : answerId ? "Update & share story" : "Save & create story"}
      </Button>

      {answerId && conversation ? (
        <ShareSheet
          open={shareOpen}
          onClose={() => setShareOpen(false)}
          blob={blob}
          filename={`lowkie-conversation-${answerId.slice(0, 8)}.png`}
          target="answer"
          answerId={answerId}
          title="Share this conversation"
          description={mode === "link" ? "Your post, their reply and your answer, with the link attached." : "Just the image, no link. Pick where to post it."}
          link={mode === "link" && publicCode ? `${appOrigin}/r/${publicCode}` : null}
          stickerLink={mode === "link" && publicCode ? `${appOrigin}/r/${publicCode}` : null}
          snapLink={mode === "link" && publicCode ? `${appOrigin}/r/${publicCode}?t=${theme}` : null}
          preview={mode === "link" && publicCode
            ? { image: `/api/og/reply/${publicCode}`, title: `@${username}: “${clipText(body.trim(), 70)}”`, description: `Answering: “${clipText(question, 80)}”`, url: `${appOrigin}/r/${publicCode}` }
            : null}
          caption={mode === "link" ? "Someone replied to my post anonymously 👀 See what I said and reply too:" : `“${question}” → ${body.trim()}`}
          copyLabel={mode === "link" ? "Copy conversation link" : "Copy my answer"}
        />
      ) : answerId ? (
        <ShareSheet
          open={shareOpen}
          onClose={() => setShareOpen(false)}
          blob={blob}
          filename={`lowkie-answer-${answerId.slice(0, 8)}.png`}
          target="answer"
          answerId={answerId}
          title="Share your answer"
          description="Your 1080×1920 story card is ready."
          link={visibility === "public" ? `${publicAppUrl()}/answers/${answerId}` : `${publicAppUrl()}/send/${username}?src=story`}
          stickerLink={`${publicAppUrl()}/send/${username}?src=story`}
          snapLink={visibility === "public" ? `${publicAppUrl()}/answers/${answerId}` : `${publicAppUrl()}/send/${username}?src=snapchat`}
          preview={visibility === "public"
            ? { image: `/answers/${answerId}/opengraph-image`, title: `@${username} answered an anonymous message`, description: question, url: `${publicAppUrl()}/answers/${answerId}` }
            : { image: `/u/${username}/opengraph-image`, title: `Send @${username} an anonymous message`, url: `${publicAppUrl()}/send/${username}` }}
          caption="Answered on Lowkie 👀 Send me an anonymous message:"
          copyLabel={visibility === "public" ? "Copy answer link" : "Copy my anonymous link"}
        />
      ) : null}
    </section>
  );
}

"use client";

import { Check, Megaphone } from "lucide-react";
import Link from "next/link";
import { useCallback, useRef, useState } from "react";
import { QuestionStudio } from "@/components/ai/question-studio";
import { ShareSheet } from "@/components/answer/share-sheet";
import { PromptCanvas } from "@/components/answer/story-canvas";
import { ThemePicker } from "@/components/answer/theme-picker";
import { PostPhotoPicker, usePostPhoto, type PostPhoto } from "@/components/posts/post-photo-picker";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/card";
import { useToast } from "@/components/ui/toast";
import { api } from "@/lib/api-client";
import { LIMITS } from "@/lib/constants";
import { canvasToBlob, renderPromptCard } from "@/lib/story-card/render";
import type { StoryThemeId } from "@/lib/story-card/themes";
import { publicAppUrl } from "@/lib/utils";

const QUICK_POSTS = [
  "whats up guys 👋",
  "confession time 🤫 tell me your deepest secret",
  "rate me 1 to 10. be honest 👀",
  "ask me anything 💬",
  "who's your crush? I won't tell 😳",
  "tell me something you've never told me",
];

/** Attaches the photo to the new post so the link page shows it too. Returns false on failure. */
async function uploadPhoto(postId: string, photo: PostPhoto): Promise<boolean> {
  try {
    const form = new FormData();
    form.append("photo", photo.blob, photo.blob.type === "image/webp" ? "post.webp" : "post.jpg");
    const res = await fetch(`/api/prompts/${postId}/photo`, { method: "POST", body: form, credentials: "same-origin" });
    return res.ok;
  } catch {
    return false;
  }
}

interface Created {
  id: string;
  code: string;
  text: string;
}

/**
 * Create a post ("whats up guys", "confession time…"), get a link for that exact
 * post plus a story image, share it, and replies land in the inbox tagged with it.
 */
export function PostStudio({ username }: { username: string }) {
  const toast = useToast();
  const composer = useRef<HTMLTextAreaElement>(null);
  const [text, setText] = useState("");
  const [theme, setTheme] = useState<StoryThemeId>("gradient");
  const [creating, setCreating] = useState(false);
  const [created, setCreated] = useState<Created | null>(null);
  const [blob, setBlob] = useState<Blob | null>(null);
  const [shareOpen, setShareOpen] = useState(false);
  const showError = useCallback((message: string) => toast.show(message, { tone: "error" }), [toast]);
  const { photo, isPreparing, pick: pickPhoto, clear: clearPhoto } = usePostPhoto(showError);
  const label = `@${username} asks`;

  function pick(value: string) {
    setText(value.slice(0, LIMITS.promptMax));
    setCreated(null);
    composer.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    composer.current?.focus({ preventScroll: true });
  }

  async function createAndShare() {
    const value = text.trim();
    if (!value) return toast.show("Write something to post first 👀", { tone: "error" });
    setCreating(true);
    const res = await api<Created>("/api/prompts", { method: "POST", json: { text: value, theme } });
    if (!res.ok || !res.data) {
      setCreating(false);
      return toast.show(res.error?.message ?? "Couldn't create your post", { tone: "error" });
    }
    const post = res.data;
    setCreated(post);
    if (photo && !(await uploadPhoto(post.id, photo))) {
      toast.show("Your photo didn't save to the link page, but it's on your story image.", { tone: "error" });
    }
    try {
      const canvas = await renderPromptCard({ text: post.text, themeId: theme, label, photo: photo?.card ?? null });
      setBlob(await canvasToBlob(canvas));
      setShareOpen(true);
    } catch (e) {
      toast.show(e instanceof Error ? e.message : "Couldn't create the image, but your link still works.", { tone: "error" });
    } finally {
      setCreating(false);
    }
  }

  function handlePickPhoto(file: File) {
    setCreated(null);
    void pickPhoto(file);
  }

  function handleClearPhoto() {
    setCreated(null);
    clearPhoto();
  }

  const postLink = created ? `${publicAppUrl()}/p/${created.code}` : "";

  return (
    <div className="space-y-5">
      <section aria-labelledby="post-title" className="rounded-[2rem] border-2 border-ink bg-surface p-5 shadow-pop" id="post">
        <div className="flex items-center gap-2">
          <span className="inline-flex size-9 items-center justify-center rounded-full bg-coral text-[#16121F]"><Megaphone className="size-5" aria-hidden="true" /></span>
          <h2 id="post-title" className="font-display text-xl font-extrabold">Post something</h2>
        </div>
        <p className="mt-1 text-sm text-muted">Ask your people anything. You get a link for this post, and replies come back anonymously.</p>

        <label htmlFor="post-text" className="sr-only">Your post</label>
        <textarea
          id="post-text"
          ref={composer}
          data-testid="post-input"
          value={text}
          onChange={(e) => { setText(e.target.value.slice(0, LIMITS.promptMax)); setCreated(null); }}
          rows={3}
          maxLength={LIMITS.promptMax}
          placeholder="confession time 🤫 tell me your deepest secret"
          className="mt-4 w-full resize-none rounded-[1.5rem] border-2 border-ink bg-bg p-4 font-display text-xl font-bold leading-snug focus:outline-none"
        />
        <p className="mt-1 text-right text-xs text-muted">{text.length}/{LIMITS.promptMax}</p>

        <div className="scrollbar-none -mx-5 mt-2 flex gap-2 overflow-x-auto px-5 pb-1" role="group" aria-label="Quick posts">
          {QUICK_POSTS.map((q) => (
            <Chip key={q} active={text === q} onClick={() => pick(q)}>{q}</Chip>
          ))}
        </div>

        <div className="mt-4">
          <PostPhotoPicker photo={photo} isPreparing={isPreparing} onPick={handlePickPhoto} onClear={handleClearPhoto} />
        </div>

        {text.trim() ? (
          <div className="mt-5 space-y-4">
            <div>
              <p className="mb-2 text-sm font-bold">{photo ? "Pick a style. Your photo takes its look." : "Pick a style"}</p>
              <ThemePicker value={theme} onChange={(t) => { setTheme(t); setCreated(null); }} photoUrl={photo?.previewUrl ?? null} />
            </div>
            <PromptCanvas input={{ text: text.trim(), themeId: theme, label, photo: photo?.card ?? null }} />
          </div>
        ) : null}

        <Button className="mt-5" size="lg" block onClick={created ? () => setShareOpen(true) : createAndShare} loading={creating} disabled={!text.trim()} data-testid="post-create">
          {created ? "Share again" : "Create post & get link"}
        </Button>

        {created ? (
          <div className="mt-4 flex items-start gap-3 rounded-2xl bg-lime-soft p-3 text-sm" role="status" data-testid="post-created">
            <Check className="mt-0.5 size-5 shrink-0 text-success" aria-hidden="true" />
            <div className="min-w-0">
              <p className="font-bold">Your post is live.</p>
              <p className="break-all text-muted">{postLink.replace(/^https?:\/\//, "")}</p>
              <p className="mt-1">Replies land in your inbox tagged with this post. <Link href="/posts" className="font-bold underline">See all posts</Link></p>
            </div>
          </div>
        ) : null}
      </section>

      <QuestionStudio username={username} onPick={pick} />

      {created ? (
        <ShareSheet
          open={shareOpen}
          onClose={() => setShareOpen(false)}
          blob={blob}
          filename={`lowkie-post-${created.code}.png`}
          target="prompt"
          title="Share your post"
          description="Snapchat opens your camera with your post as a card and the link attached. Chats show this preview."
          link={postLink}
          stickerLink={postLink}
          snapLink={`${publicAppUrl()}/send/${username}?p=${created.code}&src=snapchat`}
          preview={{ image: `/api/og/prompt/${created.code}`, title: created.text, description: `Reply anonymously to @${username} on Lowkie`, url: postLink }}
          caption={`${created.text} 👀 Reply anonymously:`}
          copyLabel="Copy post + link"
        />
      ) : null}
    </div>
  );
}

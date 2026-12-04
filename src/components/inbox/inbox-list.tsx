"use client";

import { Hourglass, Search, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { EmptyInboxArt, EmptyState } from "@/components/brand/illustrations";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/card";
import { useCounts } from "@/components/shell/realtime";
import { api } from "@/lib/api-client";
import { useSwipe } from "@/lib/use-swipe";
import { LIMITS, MESSAGE_CATEGORIES, type MessageCategory } from "@/lib/constants";
import { expiryInfo } from "@/lib/expiry";
import { isGone } from "@/lib/inbox-local";
import { MessageRow, type InboxItemView } from "./message-row";

type Filter = "all" | "unread" | "pinned" | "answered" | "archived";
const FILTERS: Array<{ value: Filter; label: string }> = [
  { value: "all", label: "All" },
  { value: "unread", label: "Unread" },
  { value: "pinned", label: "Pinned" },
  { value: "answered", label: "Answered" },
  { value: "archived", label: "Archived" },
];

interface Page {
  items: InboxItemView[];
  nextCursor: string | null;
}

export interface PostOption {
  id: string;
  text: string;
}

export function InboxList({ initial, posts = [], initialPost = "" }: { initial: Page; posts?: PostOption[]; initialPost?: string }) {
  const counts = useCounts();
  const [filter, setFilter] = useState<Filter>("all");
  const [category, setCategory] = useState<MessageCategory | "">("");
  const [post, setPost] = useState(initialPost);
  const [q, setQ] = useState("");
  const [query, setQuery] = useState("");
  const [items, setItems] = useState(initial.items);
  const [cursor, setCursor] = useState(initial.nextCursor);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const sentinel = useRef<HTMLDivElement>(null);
  const swipeArea = useRef<HTMLDivElement>(null);
  const chipRow = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState(0);
  const [slide, setSlide] = useState<"left" | "right" | null>(null);
  const first = useRef(true);
  const lastSeenCount = useRef(counts.messages);

  const buildUrl = useCallback(
    (c?: string | null) => {
      const p = new URLSearchParams({ filter });
      if (category) p.set("category", category);
      if (post) p.set("prompt", post);
      if (query) p.set("q", query);
      if (c) p.set("cursor", c);
      return `/api/inbox?${p.toString()}`;
    },
    [filter, category, query, post],
  );

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    const res = await api<Page>(buildUrl());
    setLoading(false);
    if (!res.ok || !res.data) return setError(res.error?.message ?? "Couldn't load messages");
    setItems(res.data.items);
    setCursor(res.data.nextCursor);
  }, [buildUrl]);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    void reload();
  }, [reload]);

  useEffect(() => {
    const t = window.setTimeout(() => setQuery(q.trim()), 300);
    return () => window.clearTimeout(t);
  }, [q]);

  // New messages arrived via the polling provider → refresh the first page.
  useEffect(() => {
    if (counts.messages > lastSeenCount.current && filter === "all" && !query && !category && !post) void reload();
    lastSeenCount.current = counts.messages;
  }, [counts.messages, filter, query, category, post, reload]);

  const loadMore = useCallback(async () => {
    if (!cursor || loading) return;
    setLoading(true);
    const res = await api<Page>(buildUrl(cursor));
    setLoading(false);
    if (!res.ok || !res.data) return setError(res.error?.message ?? "Couldn't load more");
    const page = res.data;
    setItems((prev) => [...prev, ...page.items.filter((i) => !prev.some((p) => p.id === i.id))]);
    setCursor(page.nextCursor);
  }, [cursor, loading, buildUrl]);

  useEffect(() => {
    const el = sentinel.current;
    if (!el || !cursor) return;
    const io = new IntersectionObserver((entries) => {
      if (entries[0]?.isIntersecting) void loadMore();
    }, { rootMargin: "400px" });
    io.observe(el);
    return () => io.disconnect();
  }, [cursor, loadMore]);

  function changeFilter(next: Filter) {
    if (next === filter) return;
    const from = FILTERS.findIndex((f) => f.value === filter);
    const to = FILTERS.findIndex((f) => f.value === next);
    setSlide(to > from ? "left" : "right");
    setFilter(next);
  }

  // Swipe the message grid sideways to move between tabs, like a native app.
  useSwipe(swipeArea, {
    threshold: 70,
    onMove: (dx) => setDrag(Math.max(-60, Math.min(60, dx * 0.35))),
    onSwipe: (dir) => {
      const i = FILTERS.findIndex((f) => f.value === filter);
      const next = FILTERS[dir === "left" ? i + 1 : i - 1];
      if (next) changeFilter(next.value);
    },
  });

  // Keep the active tab visible in the chip row.
  useEffect(() => {
    const active = chipRow.current?.querySelector<HTMLElement>("[aria-pressed='true']");
    active?.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "center" });
  }, [filter]);

  const filtered = Boolean(query || filter !== "all" || category || post);
  const shown = items.filter((i) => !isGone(i.id));

  return (
    <div>
      <ExpiryNotice items={shown} />
      <div className="relative">
        <Search className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-muted" aria-hidden="true" />
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search messages"
          aria-label="Search messages"
          maxLength={80}
          className="h-12 w-full rounded-full border-2 border-line bg-surface pl-12 pr-12 focus:border-ink focus:outline-none"
        />
        {q ? (
          <button type="button" onClick={() => setQ("")} aria-label="Clear search" className="absolute right-1 top-1/2 inline-flex size-10 -translate-y-1/2 items-center justify-center rounded-full">
            <X className="size-4" />
          </button>
        ) : null}
      </div>
      <div ref={chipRow} className="scrollbar-none -mx-4 mt-3 flex snap-x gap-2 overflow-x-auto scroll-px-4 px-4 pb-1" role="group" aria-label="Filter messages">
        {FILTERS.map((f) => (
          <Chip key={f.value} active={filter === f.value} onClick={() => changeFilter(f.value)}>{f.label}</Chip>
        ))}
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value as MessageCategory | "")}
          aria-label="Filter by type"
          className="h-10 shrink-0 rounded-full border-2 border-line bg-surface px-3 text-sm font-bold"
        >
          <option value="">All types</option>
          {MESSAGE_CATEGORIES.map((c) => (
            <option key={c} value={c}>{c.charAt(0).toUpperCase() + c.slice(1)}</option>
          ))}
        </select>
        {posts.length ? (
          <select
            value={post}
            onChange={(e) => setPost(e.target.value)}
            aria-label="Filter by post"
            data-testid="inbox-post-filter"
            className="h-10 max-w-56 shrink-0 rounded-full border-2 border-line bg-surface px-3 text-sm font-bold"
          >
            <option value="">All posts</option>
            {posts.map((p) => (
              <option key={p.id} value={p.id}>{p.text.length > 32 ? `${p.text.slice(0, 31)}…` : p.text}</option>
            ))}
          </select>
        ) : null}
      </div>

      {error ? (
        <div role="alert" className="mt-4 flex items-center justify-between gap-3 rounded-2xl bg-coral-soft p-3 text-sm font-semibold">
          {error} <Button size="sm" variant="dark" onClick={reload}>Retry</Button>
        </div>
      ) : null}

      <p className="mt-2 text-center text-xs font-semibold text-muted sm:hidden">Swipe left or right to switch tabs · tap an envelope to open it</p>

      <div
        ref={swipeArea}
        className="min-h-[50dvh]"
        style={{ transform: drag ? `translateX(${drag}px)` : undefined, transition: drag ? "none" : "transform 200ms cubic-bezier(0.16, 1, 0.3, 1)" }}
      >
      <div key={filter} className={slide === "left" ? "animate-slide-in-left" : slide === "right" ? "animate-slide-in-right" : undefined}>
      {shown.length === 0 && !loading ? (
        <EmptyState
          art={<EmptyInboxArt />}
          title={filtered ? "Nothing here" : "Your inbox is waiting"}
          body={filtered ? "No messages match these filters." : "Share your link and anonymous messages will show up here."}
        />
      ) : (
        <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4" aria-busy={loading}>
          {shown.map((item) => (
            <li key={item.id}><MessageRow item={item} /></li>
          ))}
        </ul>
      )}
      </div>
      </div>
      <div ref={sentinel} className="h-8" aria-hidden="true" />
      {cursor ? (
        <div className="flex justify-center"><Button variant="soft" onClick={loadMore} loading={loading}>Load more</Button></div>
      ) : null}
    </div>
  );
}

/**
 * Tells people up front that messages disappear, and nudges harder when some are about to go.
 * Replying keeps a message, so that's the action we point to.
 */
function ExpiryNotice({ items }: { items: InboxItemView[] }) {
  const soon = items.filter((i) => expiryInfo(i.expiresAt)?.soon).length;
  return (
    <div
      role="note"
      data-testid="inbox-expiry-notice"
      className={
        soon > 0
          ? "mb-3 flex items-start gap-3 rounded-2xl border-2 border-[#C9222B] bg-coral-soft p-3 text-sm"
          : "mb-3 flex items-start gap-3 rounded-2xl bg-surface-2 p-3 text-sm"
      }
    >
      <span className={soon > 0 ? "mt-0.5 inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-[#C9222B] text-white" : "mt-0.5 inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-ink text-bg"}>
        <Hourglass className="size-4" aria-hidden="true" />
      </span>
      <p className="leading-snug" suppressHydrationWarning>
        {soon > 0 ? (
          <>
            <strong className="font-extrabold">
              {soon === 1 ? "1 message disappears" : `${soon} messages disappear`} in the next {LIMITS.messageExpiringSoonHours} hours.
            </strong>{" "}
            {soon === 1 ? "Reply to keep it." : "Reply to keep them."}
          </>
        ) : (
          <>
            <strong className="font-extrabold">Messages disappear {LIMITS.messageLifetimeHours} hours after they arrive.</strong>{" "}
            Reply to one to keep it.
          </>
        )}
      </p>
    </div>
  );
}

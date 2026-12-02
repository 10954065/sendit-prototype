"use client";

import { useState } from "react";
import { EmptyAnswersArt, EmptyState } from "@/components/brand/illustrations";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api-client";
import { AnswerCard, type AnswerCardData } from "./answer-card";

interface Page {
  items: AnswerCardData[];
  nextCursor: string | null;
}

export function AnswerFeed({ initial, username, signedIn, emptyTitle, emptyBody }: { initial: Page; username?: string; signedIn: boolean; emptyTitle: string; emptyBody: string }) {
  const [items, setItems] = useState(initial.items);
  const [cursor, setCursor] = useState(initial.nextCursor);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function more() {
    if (!cursor) return;
    setLoading(true);
    const p = new URLSearchParams({ cursor });
    if (username) p.set("username", username);
    const res = await api<Page>(`/api/answers?${p.toString()}`);
    setLoading(false);
    if (!res.ok || !res.data) return setError(res.error?.message ?? "Couldn't load more");
    const page = res.data;
    setItems((prev) => [...prev, ...page.items.filter((i) => !prev.some((x) => x.id === i.id))]);
    setCursor(page.nextCursor);
  }

  if (items.length === 0) return <EmptyState art={<EmptyAnswersArt />} title={emptyTitle} body={emptyBody} />;
  return (
    <div>
      <ul className="grid gap-4 sm:grid-cols-2">
        {items.map((a) => (
          <li key={a.id}><AnswerCard answer={a} signedIn={signedIn} /></li>
        ))}
      </ul>
      {error ? <p role="alert" className="mt-4 text-center text-sm font-semibold text-danger">{error}</p> : null}
      {cursor ? <div className="mt-6 flex justify-center"><Button variant="soft" onClick={more} loading={loading}>Load more</Button></div> : null}
    </div>
  );
}

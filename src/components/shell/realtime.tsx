"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";

interface Counts {
  messages: number;
  notifications: number;
}

/**
 * Realtime provider abstraction. V1 ships a polling implementation (works on every
 * host and browser). A push/WebSocket provider can implement `subscribe` later
 * without changing consumers.
 */
interface RealtimeProvider {
  subscribe(onCounts: (c: Counts) => void): () => void;
  refresh(): void;
}

function createPollingProvider(intervalMs: number): RealtimeProvider {
  const listeners = new Set<(c: Counts) => void>();
  let timer: number | undefined;
  let inflight = false;
  const tick = async () => {
    if (inflight || document.visibilityState !== "visible" || !navigator.onLine) return;
    inflight = true;
    try {
      const res = await fetch("/api/inbox/unread-count", { credentials: "same-origin", cache: "no-store" });
      if (res.ok) {
        const body = (await res.json()) as { data?: Counts };
        if (body.data) listeners.forEach((l) => l(body.data as Counts));
      }
    } catch {
      /* offline or transient; the next tick retries */
    } finally {
      inflight = false;
    }
  };
  const onVisible = () => { if (document.visibilityState === "visible") void tick(); };
  return {
    subscribe(onCounts) {
      listeners.add(onCounts);
      if (listeners.size === 1) {
        void tick();
        timer = window.setInterval(tick, intervalMs);
        document.addEventListener("visibilitychange", onVisible);
        window.addEventListener("online", onVisible);
      }
      return () => {
        listeners.delete(onCounts);
        if (listeners.size === 0) {
          window.clearInterval(timer);
          document.removeEventListener("visibilitychange", onVisible);
          window.removeEventListener("online", onVisible);
        }
      };
    },
    refresh: () => void tick(),
  };
}

const CountsContext = createContext<(Counts & { refresh: () => void }) | null>(null);

export function RealtimeCountsProvider({ initial, children }: { initial: Counts; children: React.ReactNode }) {
  const [counts, setCounts] = useState<Counts>(initial);
  const provider = useRef<RealtimeProvider | null>(null);
  useEffect(() => {
    provider.current = createPollingProvider(25_000);
    const unsubscribe = provider.current.subscribe(setCounts);
    return unsubscribe;
  }, []);
  const refresh = useCallback(() => provider.current?.refresh(), []);
  const value = useMemo(() => ({ ...counts, refresh }), [counts, refresh]);
  useEffect(() => {
    // App badge on supported installed PWAs (Chromium). No-op elsewhere.
    const nav = navigator as Navigator & { setAppBadge?: (n: number) => Promise<void>; clearAppBadge?: () => Promise<void> };
    if (counts.messages > 0) void nav.setAppBadge?.(counts.messages).catch(() => undefined);
    else void nav.clearAppBadge?.().catch(() => undefined);
  }, [counts.messages]);
  return <CountsContext.Provider value={value}>{children}</CountsContext.Provider>;
}

export function useCounts() {
  return useContext(CountsContext) ?? { messages: 0, notifications: 0, refresh: () => undefined };
}

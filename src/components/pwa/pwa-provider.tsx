"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { useToast } from "@/components/ui/toast";
import { useBrowserStore, useClientValue } from "@/lib/use-client-value";

type Platform = "ios" | "android" | "desktop" | "other";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

interface PwaState {
  platform: Platform;
  /** True when running as an installed app (standalone display mode). */
  isStandalone: boolean;
  /** True when the browser offered a native install prompt we can trigger. */
  canPromptInstall: boolean;
  /** iOS Safari: install only via Share → Add to Home Screen. */
  needsIosInstructions: boolean;
  isIosNonSafari: boolean;
  online: boolean;
  promptInstall: () => Promise<"accepted" | "dismissed" | "unavailable">;
  installSnoozed: boolean;
  snoozeInstall: () => void;
}

const PwaContext = createContext<PwaState | null>(null);
const SNOOZE_KEY = "lowkie:install-snoozed-until";
const SNOOZE_DAYS = 14;

function detectPlatform(ua: string): Platform {
  if (/iphone|ipad|ipod/i.test(ua) || (/macintosh/i.test(ua) && "ontouchend" in document)) return "ios";
  if (/android/i.test(ua)) return "android";
  if (/windows|macintosh|linux|cros/i.test(ua)) return "desktop";
  return "other";
}

function readSnooze(): boolean {
  try {
    const until = Number(localStorage.getItem(SNOOZE_KEY) ?? 0);
    return until > Date.now();
  } catch {
    return false;
  }
}

const STANDALONE_QUERY = "(display-mode: standalone)";

function subscribeStandalone(onChange: () => void): () => void {
  const mq = window.matchMedia(STANDALONE_QUERY);
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
}

function readStandalone(): boolean {
  return window.matchMedia(STANDALONE_QUERY).matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
}

function subscribeOnline(onChange: () => void): () => void {
  window.addEventListener("online", onChange);
  window.addEventListener("offline", onChange);
  return () => {
    window.removeEventListener("online", onChange);
    window.removeEventListener("offline", onChange);
  };
}

export function PwaProvider({ children }: { children: React.ReactNode }) {
  const toast = useToast();
  const deferred = useRef<BeforeInstallPromptEvent | null>(null);
  const [canPromptInstall, setCanPromptInstall] = useState(false);
  const platform = useClientValue<Platform>(() => detectPlatform(navigator.userAgent), "other");
  const isIosNonSafari = useClientValue(() => /CriOS|FxiOS|EdgiOS|OPiOS|GSA\//.test(navigator.userAgent), false);
  const isStandalone = useBrowserStore(subscribeStandalone, readStandalone, false);
  const online = useBrowserStore(subscribeOnline, () => navigator.onLine, true);
  const storedSnooze = useClientValue(readSnooze, true);
  const [snoozedNow, setSnoozedNow] = useState(false);
  const installSnoozed = storedSnooze || snoozedNow;

  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault();
      deferred.current = e as BeforeInstallPromptEvent;
      setCanPromptInstall(true);
    };
    const onInstalled = () => {
      deferred.current = null;
      setCanPromptInstall(false);
      toast.show("Lowkie is on your home screen 🎉", { tone: "success" });
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, [toast]);

  // Service worker registration + "new version available" flow.
  useEffect(() => {
    if (!("serviceWorker" in navigator) || process.env.NODE_ENV !== "production") return;
    // Only reload when the *user* accepted an update. The first install also fires
    // controllerchange (clients.claim) and must never reload the page under them.
    let updateAccepted = false;
    let refreshing = false;
    const onControllerChange = () => {
      if (!updateAccepted || refreshing) return;
      refreshing = true;
      window.location.reload();
    };
    navigator.serviceWorker.addEventListener("controllerchange", onControllerChange);

    const offerUpdate = (worker: ServiceWorker) => {
      toast.show("A new version of Lowkie is ready.", {
        durationMs: 15000,
        action: {
          label: "Update",
          onClick: () => {
            updateAccepted = true;
            worker.postMessage({ type: "SKIP_WAITING" });
          },
        },
      });
    };

    navigator.serviceWorker
      .register("/sw.js", { scope: "/" })
      .then((reg) => {
        if (reg.waiting && navigator.serviceWorker.controller) offerUpdate(reg.waiting);
        reg.addEventListener("updatefound", () => {
          const sw = reg.installing;
          sw?.addEventListener("statechange", () => {
            if (sw.state === "installed" && navigator.serviceWorker.controller) offerUpdate(sw);
          });
        });
        const interval = window.setInterval(() => reg.update().catch(() => undefined), 60 * 60 * 1000);
        return () => window.clearInterval(interval);
      })
      .catch(() => undefined);
    return () => navigator.serviceWorker.removeEventListener("controllerchange", onControllerChange);
  }, [toast]);

  const promptInstall = useCallback(async () => {
    const e = deferred.current;
    if (!e) return "unavailable" as const;
    await e.prompt();
    const { outcome } = await e.userChoice;
    deferred.current = null;
    setCanPromptInstall(false);
    return outcome;
  }, []);

  const snoozeInstall = useCallback(() => {
    try {
      localStorage.setItem(SNOOZE_KEY, String(Date.now() + SNOOZE_DAYS * 86_400_000));
    } catch {
      /* storage may be unavailable (private mode) — snooze for this session only */
    }
    setSnoozedNow(true);
  }, []);

  const value = useMemo<PwaState>(
    () => ({
      platform,
      isStandalone,
      canPromptInstall,
      needsIosInstructions: platform === "ios" && !isStandalone,
      isIosNonSafari,
      online,
      promptInstall,
      installSnoozed,
      snoozeInstall,
    }),
    [platform, isStandalone, canPromptInstall, isIosNonSafari, online, promptInstall, installSnoozed, snoozeInstall],
  );

  return (
    <PwaContext.Provider value={value}>
      {!online ? (
        <div role="status" className="fixed inset-x-0 top-0 z-[70] bg-ink pt-safe text-center text-sm font-bold text-bg">
          <div className="px-4 py-2">You&apos;re offline — we&apos;ll reconnect automatically.</div>
        </div>
      ) : null}
      {children}
    </PwaContext.Provider>
  );
}

export function usePwa(): PwaState {
  const ctx = useContext(PwaContext);
  if (!ctx) throw new Error("usePwa must be used within <PwaProvider>");
  return ctx;
}

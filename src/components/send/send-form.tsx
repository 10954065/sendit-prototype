"use client";

import { Check, Lock, ShieldCheck, WifiOff } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Button, buttonClass } from "@/components/ui/button";
import { api } from "@/lib/api-client";
import { CONSENT_VERSION, LIMITS } from "@/lib/constants";
import { haptic } from "@/lib/share";
import { cn, newNonce } from "@/lib/utils";

interface SendFormProps {
  username: string;
  displayName: string;
  composeToken: string;
  /** Signed-in senders must choose a consent mode; guests are always anonymous. */
  registered: boolean;
  source: string | null;
  /** Set when replying to a specific post (/p/[code]). */
  promptCode?: string | null;
}

type Consent = "anonymous_forever" | "reveal_eligible";
type Status = { kind: "idle" } | { kind: "sending" } | { kind: "sent" } | { kind: "error"; message: string; offline: boolean };

export function SendForm({ username, displayName, composeToken, registered, source, promptCode = null }: SendFormProps) {
  const draftKey = `lowkie:draft:${username}`;
  const [body, setBody] = useState("");
  const [consent, setConsent] = useState<Consent>("anonymous_forever");
  const [revealConfirmed, setRevealConfirmed] = useState(false);
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const nonce = useRef(newNonce());
  const honeypot = useRef<HTMLInputElement>(null);

  // Keep an unsent draft across reloads/offline (session only, this device).
  // Restored after hydration on purpose: sessionStorage does not exist during SSR,
  // so reading it in the initial state would cause a hydration mismatch.
  useEffect(() => {
    try {
      const saved = sessionStorage.getItem(draftKey);
      // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time sync from browser storage (external system)
      if (saved) setBody(saved);
    } catch {
      /* storage unavailable */
    }
  }, [draftKey]);
  useEffect(() => {
    try {
      if (body) sessionStorage.setItem(draftKey, body);
      else sessionStorage.removeItem(draftKey);
    } catch {
      /* storage unavailable */
    }
  }, [body, draftKey]);

  async function submit(e?: React.FormEvent) {
    e?.preventDefault();
    const text = body.trim();
    if (!text) return setStatus({ kind: "error", message: "Write something first 👀", offline: false });
    if (consent === "reveal_eligible" && !revealConfirmed) {
      return setStatus({ kind: "error", message: "Tick the box to confirm you understand Reveal-Eligible, or choose Anonymous Forever.", offline: false });
    }
    setStatus({ kind: "sending" });
    const res = await api<{ delivered: boolean }>("/api/messages", {
      method: "POST",
      json: {
        username,
        body: text,
        clientNonce: nonce.current,
        composeToken,
        website: honeypot.current?.value ?? "",
        consent: registered ? consent : "anonymous_forever",
        revealConsentConfirmed: registered && consent === "reveal_eligible" ? revealConfirmed : false,
        ...(source ? { ref: source } : {}),
        ...(promptCode ? { prompt: promptCode } : {}),
      },
    });
    if (!res.ok) {
      // Keep the same nonce so a retry of THIS message can never be delivered twice.
      setStatus({
        kind: "error",
        offline: res.offline,
        message: res.offline ? "You're offline. Your message was NOT sent. It's saved here. Reconnect and tap retry." : res.error?.message ?? "Couldn't send. Try again.",
      });
      return;
    }
    haptic([10, 40, 10]);
    setBody("");
    nonce.current = newNonce();
    setStatus({ kind: "sent" });
  }

  if (status.kind === "sent") {
    return (
      <div className="rounded-[2rem] border-2 border-ink bg-lime p-6 text-center text-[#16121F] shadow-pop" role="status" data-testid="send-success">
        <span className="mx-auto inline-flex size-14 items-center justify-center rounded-full bg-[#16121F] text-lime"><Check className="size-7" strokeWidth={3} /></span>
        <h2 className="mt-4 font-display text-3xl font-extrabold">Sent lowkie!</h2>
        <p className="mt-1 font-medium">Your message is in {displayName}&apos;s inbox. They&apos;ll never know it was you{registered && consent === "reveal_eligible" ? ", unless a future reveal feature launches and your consent still applies" : ""}.</p>
        <div className="mt-6 grid gap-2">
          <Link href={`/register?ref=${encodeURIComponent(username)}`} className={buttonClass("dark", "lg", "w-full")} data-testid="viral-cta">
            Get your own anonymous messages
          </Link>
          <Button variant="ghost" className="text-[#16121F]" onClick={() => setStatus({ kind: "idle" })}>Send another</Button>
        </div>
      </div>
    );
  }

  const remaining = LIMITS.messageMax - body.length;
  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <div className="rounded-[2rem] border-2 border-ink bg-surface p-2 shadow-pop focus-within:ring-2 focus-within:ring-ring/60">
        <label htmlFor="message" className="sr-only">Your anonymous message to {displayName}</label>
        <textarea
          id="message"
          data-testid="send-input"
          value={body}
          onChange={(e) => setBody(e.target.value.slice(0, LIMITS.messageMax))}
          maxLength={LIMITS.messageMax}
          rows={5}
          enterKeyHint="send"
          placeholder={promptCode ? "Type your anonymous reply…" : `Send ${displayName} an anonymous message…`}
          className="block min-h-36 w-full resize-none rounded-[1.5rem] bg-transparent p-4 text-lg font-semibold leading-snug focus:outline-none"
        />
        <div className="flex items-center justify-between px-3 pb-2 text-xs font-bold text-muted">
          <span className="inline-flex items-center gap-1"><Lock className="size-3.5" aria-hidden="true" /> {registered && consent === "reveal_eligible" ? "Reveal-Eligible" : "100% anonymous"}</span>
          <span className={cn(remaining < 40 && "text-coral-strong")} aria-live="polite">{remaining}</span>
        </div>
      </div>

      {/* Honeypot: hidden from people and assistive tech; bots tend to fill it. */}
      <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label>Website <input ref={honeypot} type="text" name="website" tabIndex={-1} autoComplete="off" /></label>
      </div>

      {registered ? (
        <fieldset className="space-y-2 rounded-[1.5rem] border-2 border-line bg-surface p-4">
          <legend className="px-1 text-sm font-extrabold">How anonymous should this be?</legend>
          <label className={cn("flex cursor-pointer gap-3 rounded-2xl border-2 p-3", consent === "anonymous_forever" ? "border-ink bg-lime-soft" : "border-line")}>
            <input type="radio" name="consent" value="anonymous_forever" checked={consent === "anonymous_forever"} onChange={() => { setConsent("anonymous_forever"); setRevealConfirmed(false); }} className="mt-1 size-5 shrink-0 accent-[#16121F]" data-testid="consent-anonymous" />
            <span>
              <span className="block font-bold">Anonymous Forever <span className="text-xs font-semibold text-muted">(default)</span></span>
              <span className="block text-sm text-muted">Never linked to your profile for {displayName}. This can never be changed.</span>
            </span>
          </label>
          <label className={cn("flex cursor-pointer gap-3 rounded-2xl border-2 p-3", consent === "reveal_eligible" ? "border-ink bg-coral-soft" : "border-line")}>
            <input type="radio" name="consent" value="reveal_eligible" checked={consent === "reveal_eligible"} onChange={() => setConsent("reveal_eligible")} className="mt-1 size-5 shrink-0 accent-[#16121F]" data-testid="consent-reveal" />
            <span>
              <span className="block font-bold">Reveal-Eligible</span>
              <span className="block text-sm text-muted">Optional. Lets this message become eligible for a possible future reveal feature.</span>
            </span>
          </label>
          {consent === "reveal_eligible" ? (
            <div className="rounded-2xl bg-surface-2 p-3 text-sm" data-testid="reveal-explainer">
              <p className="font-bold">What Reveal-Eligible means (consent v{CONSENT_VERSION}):</p>
              <ul className="ml-4 mt-1 list-disc space-y-1 text-muted">
                <li>Nothing is revealed today. There is no reveal feature in this version of Lowkie.</li>
                <li>If one launches, only your public Lowkie <strong>display name and @username</strong> could be shown to {displayName} for this message.</li>
                <li>Your email, phone number, IP address, device, location and other private data are <strong>never</strong> shared.</li>
                <li>We&apos;ll give you a way to withdraw this consent before any reveal feature goes live.</li>
              </ul>
              <label className="mt-3 flex cursor-pointer items-start gap-3 font-semibold">
                <input type="checkbox" checked={revealConfirmed} onChange={(e) => setRevealConfirmed(e.target.checked)} className="mt-0.5 size-5 shrink-0 accent-[#FF5B37]" data-testid="consent-confirm" />
                I understand and choose Reveal-Eligible for this message.
              </label>
            </div>
          ) : null}
        </fieldset>
      ) : null}

      {status.kind === "error" ? (
        <div role="alert" className="flex items-start gap-3 rounded-2xl border-2 border-ink bg-coral-soft p-3 text-sm font-semibold" data-testid="send-error">
          {status.offline ? <WifiOff className="mt-0.5 size-5 shrink-0" aria-hidden="true" /> : null}
          <span className="flex-1">{status.message}</span>
          {status.offline ? <Button size="sm" variant="dark" onClick={() => void submit()}>Retry</Button> : null}
        </div>
      ) : null}

      <div className="sticky bottom-0 -mx-1 bg-gradient-to-t from-bg via-bg to-transparent px-1 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3">
        <Button type="submit" size="lg" block loading={status.kind === "sending"} data-testid="send-submit">Send anonymously</Button>
        <p className="mt-2 flex items-center justify-center gap-1 text-center text-xs text-muted">
          <ShieldCheck className="size-3.5" aria-hidden="true" /> No account needed. Be kind: abuse is reported and removed.
        </p>
      </div>
    </form>
  );
}

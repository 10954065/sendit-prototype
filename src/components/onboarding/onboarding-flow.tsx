"use client";

import { AtSign, Check, Loader2, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { LinkCard } from "@/components/share/link-card";
import { Button, buttonClass } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/field";
import { api } from "@/lib/api-client";
import { LIMITS } from "@/lib/constants";
import { normalizeUsername, onboardingSchema, usernameProblem } from "@/lib/validation";

type Availability = { state: "idle" | "checking" | "ok" | "bad"; message?: string };

const PROBLEM_COPY = {
  length: "Use 3 to 24 characters",
  format: "Letters, numbers, _ and . only",
  reserved: "That one's reserved",
  taken: "Already taken. Try another",
} as const;

function suggestUsername(name: string): string {
  const base = name.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "").slice(0, 16);
  return base.length >= 3 ? base : "";
}

export function OnboardingFlow({ defaultName, referrer }: { defaultName: string; referrer: string | null }) {
  const router = useRouter();
  const [step, setStep] = useState<"profile" | "done">("profile");
  const [username, setUsername] = useState(() => suggestUsername(defaultName));
  const [displayName, setDisplayName] = useState(defaultName);
  const [bio, setBio] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [claimed, setClaimed] = useState<string | null>(null);

  const [remote, setRemote] = useState<{ u: string; result: Availability } | null>(null);
  const normalized = normalizeUsername(username);
  const localProblem = normalized ? usernameProblem(normalized) : null;
  // Derived during render: local rules apply instantly, server answers are keyed by username.
  const availability: Availability = !normalized
    ? { state: "idle" }
    : localProblem
      ? { state: "bad", message: PROBLEM_COPY[localProblem] }
      : remote?.u === normalized
        ? remote.result
        : { state: "checking" };

  useEffect(() => {
    if (!normalized || localProblem) return;
    const t = window.setTimeout(async () => {
      const res = await api<{ available: boolean; reason: keyof typeof PROBLEM_COPY | null }>(`/api/username/check?u=${encodeURIComponent(normalized)}`);
      setRemote({
        u: normalized,
        result: !res.ok ? { state: "idle" } : res.data?.available ? { state: "ok", message: "Available!" } : { state: "bad", message: PROBLEM_COPY[res.data?.reason ?? "taken"] },
      });
    }, 350);
    return () => window.clearTimeout(t);
  }, [normalized, localProblem]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const parsed = onboardingSchema.safeParse({ username, displayName, bio });
    if (!parsed.success) {
      setErrors(Object.fromEntries(parsed.error.issues.map((i) => [String(i.path[0]), i.message])));
      return;
    }
    setErrors({});
    setLoading(true);
    const res = await api<{ username: string }>("/api/onboarding", { method: "POST", json: { ...parsed.data, ...(referrer ? { ref: referrer } : {}) } });
    setLoading(false);
    if (!res.ok || !res.data) {
      if (res.error?.code === "username_taken") setRemote({ u: normalized, result: { state: "bad", message: PROBLEM_COPY.taken } });
      if (res.error?.code === "already_onboarded") return router.replace("/home");
      setErrors({ form: res.error?.message ?? "Something went wrong" });
      return;
    }
    setClaimed(res.data.username);
    setStep("done");

  }

  if (step === "done" && claimed) {
    return (
      <div className="space-y-6 pt-4">
        <div>
          <p className="text-sm font-extrabold uppercase tracking-wider text-coral-strong">You&apos;re in 🎉</p>
          <h1 className="mt-1 text-4xl font-extrabold">Your link is live</h1>
          <p className="mt-2 text-muted">Drop it in your WhatsApp status, Instagram story or bio. Messages land in your inbox, totally anonymous.</p>
        </div>
        <LinkCard username={claimed} shortCode={null} prompt="Send me an anonymous message" />
        <Link href="/home" className={buttonClass("dark", "lg", "w-full")}>Go to my inbox</Link>
      </div>
    );
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-5 pt-4">
      <div>
        <p className="text-sm font-extrabold uppercase tracking-wider text-coral-strong">Step 1 of 1</p>
        <h1 className="mt-1 text-4xl font-extrabold">Claim your username</h1>
        <p className="mt-2 text-muted">This becomes your link: <strong className="text-ink">/send/{normalizeUsername(username) || "you"}</strong></p>
      </div>
      <Field label="Username" error={errors.username ?? (availability.state === "bad" ? availability.message : null)} hint={availability.state === "ok" ? "Available!" : "3 to 24 characters"}>
        {(p) => (
          <div className="relative">
            <AtSign className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-muted" aria-hidden="true" />
            <Input {...p} value={username} onChange={(e) => setUsername(e.target.value)} className="pl-11 pr-12" autoCapitalize="none" autoCorrect="off" spellCheck={false} maxLength={25} placeholder="yourname" />
            <span className="absolute right-4 top-1/2 -translate-y-1/2" aria-hidden="true">
              {availability.state === "checking" ? <Loader2 className="size-5 animate-spin text-muted" /> : availability.state === "ok" ? <Check className="size-5 text-success" /> : availability.state === "bad" ? <X className="size-5 text-danger" /> : null}
            </span>
          </div>
        )}
      </Field>
      <Field label="Display name" error={errors.displayName}>
        {(p) => <Input {...p} value={displayName} onChange={(e) => setDisplayName(e.target.value)} maxLength={LIMITS.displayNameMax} autoComplete="nickname" />}
      </Field>
      <Field label="Bio (optional)" hint={`${bio.length}/${LIMITS.bioMax}`} error={errors.bio}>
        {(p) => <Textarea {...p} value={bio} onChange={(e) => setBio(e.target.value)} maxLength={LIMITS.bioMax} rows={3} placeholder="Ask me anything 👀 · Accra · she/her" />}
      </Field>
      {errors.form ? <p role="alert" className="rounded-2xl bg-coral-soft p-3 text-sm font-semibold">{errors.form}</p> : null}
      <Button type="submit" size="lg" block loading={loading} disabled={availability.state === "bad" || availability.state === "checking"}>Create my link</Button>
    </form>
  );
}

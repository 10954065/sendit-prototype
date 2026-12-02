"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { authClient } from "@/lib/auth-client";
import { PasswordInput } from "./password-input";
import { safeNext } from "./safe-next";

export function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNext(params.get("next"));
  const [error, setError] = useState<string | null>(null);
  const [unverifiedEmail, setUnverifiedEmail] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const email = String(fd.get("email") ?? "").trim();
    const password = String(fd.get("password") ?? "");
    if (!email || !password) {
      setError("Enter your email and password.");
      return;
    }
    setLoading(true);
    setError(null);
    const { error: err } = await authClient.signIn.email({ email, password });
    setLoading(false);
    if (err) {
      if (err.status === 403 && /verif/i.test(err.message ?? "")) {
        setUnverifiedEmail(email);
        setError("Please verify your email first. Check your inbox.");
      } else if (err.status === 429) {
        setError("Too many attempts. Wait a minute and try again.");
      } else {
        setError(err.status === 401 ? "That email and password don't match." : err.message ?? "Couldn't log you in.");
      }
      return;
    }
    router.replace(next);
    router.refresh();
  }

  async function resend() {
    if (!unverifiedEmail) return;
    await authClient.sendVerificationEmail({ email: unverifiedEmail, callbackURL: "/onboarding" });
    setError("Verification email sent. Check your inbox (and spam).");
  }

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      <Field label="Email">{(p) => <Input {...p} name="email" type="email" inputMode="email" autoComplete="email" placeholder="you@example.com" />}</Field>
      <Field label="Password">{(p) => <PasswordInput {...p} name="password" autoComplete="current-password" />}</Field>
      <div className="flex justify-end">
        <Link href="/forgot-password" className="inline-flex min-h-11 items-center text-sm font-bold underline underline-offset-2">Forgot password?</Link>
      </div>
      {error ? (
        <div role="alert" className="rounded-2xl bg-coral-soft p-3 text-sm font-semibold">
          {error}
          {unverifiedEmail ? <button type="button" onClick={resend} className="ml-1 underline">Resend email</button> : null}
        </div>
      ) : null}
      <Button type="submit" block size="lg" loading={loading}>Log in</Button>
      <p className="text-center text-sm text-muted">
        New here? <Link href="/register" className="font-bold text-ink underline">Create your link</Link>
      </p>
    </form>
  );
}

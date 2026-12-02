"use client";

import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { authClient } from "@/lib/auth-client";

export default function ForgotPasswordPage() {
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const email = String(new FormData(e.currentTarget).get("email") ?? "").trim();
    if (!email) return setError("Enter your email.");
    setLoading(true);
    const { error: err } = await authClient.requestPasswordReset({ email, redirectTo: "/reset-password" });
    setLoading(false);
    // Same message whether or not the account exists (prevents account enumeration).
    if (err && err.status === 429) return setError("Too many requests. Try again later.");
    setSent(true);
  }

  if (sent) {
    return (
      <>
        <h1 className="text-4xl font-extrabold">Check your email</h1>
        <p className="mt-3 text-muted">If an account exists for that email, we&apos;ve sent a link to reset your password. It expires in 1 hour.</p>
        <Link href="/login" className="mt-8 font-bold underline">Back to log in</Link>
      </>
    );
  }
  return (
    <>
      <h1 className="text-4xl font-extrabold">Reset password</h1>
      <p className="mb-8 mt-2 text-muted">We&apos;ll email you a reset link.</p>
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        <Field label="Email" error={error}>{(p) => <Input {...p} name="email" type="email" inputMode="email" autoComplete="email" />}</Field>
        <Button type="submit" block size="lg" loading={loading}>Send reset link</Button>
        <p className="text-center text-sm"><Link href="/login" className="font-bold underline">Back to log in</Link></p>
      </form>
    </>
  );
}

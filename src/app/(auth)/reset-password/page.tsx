"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { PasswordInput } from "@/components/auth/password-input";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { authClient } from "@/lib/auth-client";
import { passwordSchema } from "@/lib/validation";

function ResetForm() {
  const params = useSearchParams();
  const router = useRouter();
  const token = params.get("token");
  const [error, setError] = useState<string | null>(params.get("error") ? "This reset link is invalid or has expired." : null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const password = String(new FormData(e.currentTarget).get("password") ?? "");
    const parsed = passwordSchema.safeParse(password);
    if (!parsed.success) return setError(parsed.error.issues[0]?.message ?? "Invalid password");
    if (!token) return setError("This reset link is invalid or has expired.");
    setLoading(true);
    const { error: err } = await authClient.resetPassword({ newPassword: parsed.data, token });
    setLoading(false);
    if (err) return setError(err.message ?? "This reset link is invalid or has expired.");
    router.replace("/login?reset=1");
  }

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      <Field label="New password" hint="8+ characters with letters and numbers" error={error}>
        {(p) => <PasswordInput {...p} name="password" autoComplete="new-password" />}
      </Field>
      <Button type="submit" block size="lg" loading={loading} disabled={!token}>Save new password</Button>
      <p className="text-center text-sm"><Link href="/forgot-password" className="font-bold underline">Request a new link</Link></p>
    </form>
  );
}

export default function ResetPasswordPage() {
  return (
    <>
      <h1 className="mb-8 text-4xl font-extrabold">Choose a new password</h1>
      <Suspense><ResetForm /></Suspense>
    </>
  );
}

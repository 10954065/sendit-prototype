"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { authClient } from "@/lib/auth-client";
import { registerSchema } from "@/lib/validation";
import { PasswordInput } from "./password-input";

export function RegisterForm() {
  const router = useRouter();
  const params = useSearchParams();
  const ref = params.get("ref");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFormError(null);
    const fd = new FormData(e.currentTarget);
    const parsed = registerSchema.safeParse({
      name: fd.get("name"),
      email: fd.get("email"),
      password: fd.get("password"),
      acceptTerms: fd.get("acceptTerms") === "on",
    });
    if (!parsed.success) {
      setErrors(Object.fromEntries(parsed.error.issues.map((i) => [String(i.path[0]), i.message])));
      return;
    }
    setErrors({});
    setLoading(true);
    const onboarding = ref ? `/onboarding?ref=${encodeURIComponent(ref)}` : "/onboarding";
    const { data, error } = await authClient.signUp.email({
      name: parsed.data.name,
      email: parsed.data.email,
      password: parsed.data.password,
      callbackURL: onboarding,
    });
    setLoading(false);
    if (error) {
      // Deliberately generic: don't confirm whether an email is registered.
      setFormError(error.status === 422 || error.code === "USER_ALREADY_EXISTS" ? "We couldn't create an account with those details. If you already have one, log in or reset your password." : error.message ?? "Couldn't create your account.");
      return;
    }
    // If email verification is required there is no session yet.
    if (!data?.token) router.push(`/verify-email?email=${encodeURIComponent(parsed.data.email)}`);
    else router.push(onboarding);
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      <Field label="Your name" error={errors.name}>
        {(p) => <Input {...p} name="name" autoComplete="name" placeholder="Ama Mensah" maxLength={50} />}
      </Field>
      <Field label="Email" error={errors.email}>
        {(p) => <Input {...p} name="email" type="email" inputMode="email" autoComplete="email" placeholder="you@example.com" />}
      </Field>
      <Field label="Password" hint="8+ characters with letters and numbers" error={errors.password}>
        {(p) => <PasswordInput {...p} name="password" autoComplete="new-password" />}
      </Field>
      <label className="flex items-start gap-3 text-sm">
        <input type="checkbox" name="acceptTerms" className="mt-0.5 size-5 shrink-0 accent-[#FF5B37]" />
        <span>
          I&apos;m 13 or older and agree to the <Link href="/terms" className="font-bold underline">Terms</Link>,{" "}
          <Link href="/privacy" className="font-bold underline">Privacy Policy</Link> and{" "}
          <Link href="/guidelines" className="font-bold underline">Community Guidelines</Link>.
        </span>
      </label>
      {errors.acceptTerms ? <p role="alert" className="text-sm font-semibold text-danger">{errors.acceptTerms}</p> : null}
      {formError ? <p role="alert" className="rounded-2xl bg-coral-soft p-3 text-sm font-semibold">{formError}</p> : null}
      <Button type="submit" block size="lg" loading={loading}>Create account</Button>
      <p className="text-center text-sm text-muted">
        Already have an account? <Link href="/login" className="font-bold text-ink underline">Log in</Link>
      </p>
    </form>
  );
}

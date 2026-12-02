"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { EmptyInboxArt } from "@/components/brand/illustrations";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";

function VerifyBody() {
  const params = useSearchParams();
  const email = params.get("email");
  const failed = params.get("error");
  const [status, setStatus] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function resend() {
    if (!email) return;
    setLoading(true);
    const { error } = await authClient.sendVerificationEmail({ email, callbackURL: "/onboarding" });
    setLoading(false);
    setStatus(error ? (error.status === 429 ? "Please wait a bit before requesting another email." : "Couldn't send the email. Try again.") : "Sent! Check your inbox and spam folder.");
  }

  return (
    <div className="text-center">
      <EmptyInboxArt className="mx-auto" />
      <h1 className="mt-6 text-4xl font-extrabold">{failed ? "Link expired" : "Check your email"}</h1>
      <p className="mt-3 text-muted">
        {failed ? "That verification link is invalid or expired. Request a new one below." : <>We sent a verification link to <strong className="text-ink">{email ?? "your email"}</strong>. Tap it to finish setting up.</>}
      </p>
      {email ? <Button className="mt-8" variant="soft" onClick={resend} loading={loading}>Resend email</Button> : null}
      {status ? <p role="status" className="mt-3 text-sm font-semibold">{status}</p> : null}
      <p className="mt-8 text-sm"><Link href="/login" className="font-bold underline">Back to log in</Link></p>
    </div>
  );
}

export default function VerifyEmailPage() {
  return <Suspense><VerifyBody /></Suspense>;
}

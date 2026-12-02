import type { Metadata } from "next";
import { Suspense } from "react";
import { LoginForm } from "@/components/auth/login-form";

export const metadata: Metadata = { title: "Log in" };

export default function LoginPage() {
  return (
    <>
      <h1 className="text-4xl font-extrabold">Welcome back</h1>
      <p className="mb-8 mt-2 text-muted">Your inbox missed you 👀</p>
      <Suspense>
        <LoginForm />
      </Suspense>
    </>
  );
}

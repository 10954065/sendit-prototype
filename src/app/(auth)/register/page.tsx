import type { Metadata } from "next";
import { Suspense } from "react";
import { RegisterForm } from "@/components/auth/register-form";

export const metadata: Metadata = { title: "Create your account" };

export default function RegisterPage() {
  return (
    <>
      <h1 className="text-4xl font-extrabold">Get your link</h1>
      <p className="mb-8 mt-2 text-muted">Takes 30 seconds. Then the anonymous messages roll in.</p>
      <Suspense>
        <RegisterForm />
      </Suspense>
    </>
  );
}

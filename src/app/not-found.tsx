import Link from "next/link";
import { LogoMark } from "@/components/brand/logo";
import { buttonClass } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center px-safe pb-safe pt-safe text-center">
      <LogoMark size={88} className="-rotate-6" />
      <p className="mt-6 font-display text-7xl font-extrabold">404</p>
      <h1 className="mt-2 text-2xl font-extrabold">This page is being very lowkie.</h1>
      <p className="mt-2 max-w-sm text-muted">It doesn&apos;t exist, moved, or the link was mistyped.</p>
      <Link href="/" className={buttonClass("primary", "lg", "mt-8")}>Take me home</Link>
    </main>
  );
}

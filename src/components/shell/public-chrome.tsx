import Link from "next/link";
import { CreatorCredit } from "@/components/brand/creator-credit";
import { Logo } from "@/components/brand/logo";
import { buttonClass } from "@/components/ui/button";

export function PublicHeader({ signedIn = false }: { signedIn?: boolean }) {
  return (
    <header className="sticky top-0 z-40 border-b-2 border-ink/10 bg-bg/90 pt-safe backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-safe">
        <Link href="/" aria-label="Lowkie home">
          <Logo size={34} />
        </Link>
        <nav aria-label="Site" className="flex items-center gap-1 sm:gap-2">
          <Link href="/answers" className="hidden h-11 items-center rounded-full px-4 text-sm font-bold hover:bg-ink/5 sm:inline-flex">Discover</Link>
          {signedIn ? (
            <Link href="/home" className={buttonClass("dark", "sm")}>Open app</Link>
          ) : (
            <>
              <Link href="/login" className="inline-flex h-11 items-center rounded-full px-2.5 text-sm font-bold hover:bg-ink/5 sm:px-4">Log in</Link>
              <Link href="/register" className={buttonClass("primary", "sm", "px-3 sm:px-4")}>
                <span className="hidden min-[360px]:inline">Get your link</span>
                <span className="min-[360px]:hidden">Join</span>
              </Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}

export function PublicFooter() {
  return (
    <footer className="border-t-2 border-ink/10 pb-safe">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-safe py-10 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Logo size={30} />
          <p className="mt-2 text-sm text-muted">Made with love in Accra, Ghana, for everyone, everywhere.</p>
        </div>
        <nav aria-label="Legal" className="flex flex-wrap gap-x-5 gap-y-2 text-sm font-semibold">
          <Link href="/guidelines" className="inline-flex min-h-11 items-center hover:underline">Community guidelines</Link>
          <Link href="/privacy" className="inline-flex min-h-11 items-center hover:underline">Privacy</Link>
          <Link href="/terms" className="inline-flex min-h-11 items-center hover:underline">Terms</Link>
          <Link href="/help" className="inline-flex min-h-11 items-center hover:underline">Help & safety</Link>
        </nav>
      </div>
      <div className="border-t-2 border-ink/10 px-safe py-3">
        <CreatorCredit />
      </div>
    </footer>
  );
}

export function PublicShell({ children, signedIn }: { children: React.ReactNode; signedIn?: boolean }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <PublicHeader signedIn={signedIn} />
      <main className="flex-1">{children}</main>
      <PublicFooter />
    </div>
  );
}

import Link from "next/link";

export function SuspendedBanner() {
  return (
    <div role="status" className="border-b-2 border-ink bg-coral-soft px-4 py-3 pt-safe text-center text-sm font-semibold">
      Your account is suspended. You can read your inbox, but can&apos;t send or post.{" "}
      <Link href="/settings/account#appeals" className="underline underline-offset-2">Appeal this decision</Link>
    </div>
  );
}

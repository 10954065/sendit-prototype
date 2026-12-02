import Link from "next/link";
import { LogoMark, Logo } from "@/components/brand/logo";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-2">
      <aside className="relative hidden overflow-hidden bg-spotlight p-12 text-cream lg:flex lg:flex-col lg:justify-between">
        <Link href="/" aria-label="Lowkie home" className="text-cream [&_svg]:fill-current">
          <Logo size={40} className="text-cream" />
        </Link>
        <div>
          <p className="font-display text-5xl font-extrabold leading-[1.05]">Say it lowkie.<br />Answer it <span className="text-coral">loud.</span></p>
          <p className="mt-4 max-w-sm text-cream/70">Anonymous messages from your people, turned into stories worth posting.</p>
        </div>
        <LogoMark size={260} className="absolute -bottom-16 -right-16 rotate-12 opacity-90" />
      </aside>
      <main className="flex flex-col px-safe pb-safe pt-safe">
        <div className="flex h-16 items-center lg:hidden">
          <Link href="/" aria-label="Lowkie home"><Logo size={32} /></Link>
        </div>
        <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-8">{children}</div>
      </main>
    </div>
  );
}

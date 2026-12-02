import Link from "next/link";
import { ChevronLeft } from "lucide-react";

export function PageHeader({ title, subtitle, back, actions }: { title: string; subtitle?: string; back?: string; actions?: React.ReactNode }) {
  return (
    <header className="flex items-center gap-2 pb-4 pt-4 lg:pt-8">
      {back ? (
        <Link href={back} aria-label="Back" className="-ml-2 inline-flex size-11 shrink-0 items-center justify-center rounded-full hover:bg-ink/5">
          <ChevronLeft className="size-6" />
        </Link>
      ) : null}
      <div className="min-w-0 flex-1">
        <h1 className="truncate text-[28px] font-extrabold leading-tight sm:text-3xl">{title}</h1>
        {subtitle ? <p className="truncate text-sm text-muted">{subtitle}</p> : null}
      </div>
      {actions ? <div className="flex shrink-0 items-center gap-1">{actions}</div> : null}
    </header>
  );
}

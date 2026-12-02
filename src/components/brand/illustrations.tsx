import { cn } from "@/lib/utils";

/** Original empty-state illustrations in the Lowkie style (bubbles, wink, sparkles). */
export function EmptyInboxArt({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 240 180" className={cn("h-auto w-48", className)} aria-hidden="true">
      <ellipse cx="120" cy="164" rx="80" ry="8" fill="currentColor" opacity="0.08" />
      <rect x="40" y="40" width="160" height="104" rx="22" fill="#FFF6EA" stroke="#16121F" strokeWidth="4" />
      <path d="M40 62l80 46 80-46" fill="none" stroke="#16121F" strokeWidth="4" strokeLinejoin="round" />
      <g transform="translate(130 6) rotate(8)">
        <rect width="78" height="52" rx="16" fill="#FF5B37" stroke="#16121F" strokeWidth="4" />
        <path d="M18 52l-4 16 18-16" fill="#FF5B37" stroke="#16121F" strokeWidth="4" strokeLinejoin="round" />
        <path d="M20 28q8-9 16 0" fill="none" stroke="#16121F" strokeWidth="5" strokeLinecap="round" />
        <circle cx="54" cy="25" r="5" fill="#16121F" />
      </g>
      <path d="M30 30c1 8 4 11 12 12-8 1-11 4-12 12-1-8-4-11-12-12 8-1 11-4 12-12z" fill="#C8F560" stroke="#16121F" strokeWidth="3" />
    </svg>
  );
}

export function EmptyAnswersArt({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 240 180" className={cn("h-auto w-48", className)} aria-hidden="true">
      <ellipse cx="120" cy="166" rx="74" ry="8" fill="currentColor" opacity="0.08" />
      <rect x="78" y="14" width="84" height="148" rx="16" fill="#7B3CFF" stroke="#16121F" strokeWidth="4" />
      <rect x="90" y="40" width="60" height="34" rx="10" fill="#FFF6EA" stroke="#16121F" strokeWidth="3" />
      <rect x="92" y="88" width="56" height="8" rx="4" fill="#FFF6EA" />
      <rect x="100" y="104" width="40" height="8" rx="4" fill="#FFF6EA" />
      <rect x="92" y="132" width="56" height="16" rx="8" fill="#C8F560" stroke="#16121F" strokeWidth="3" />
      <path d="M190 54c1 9 5 13 14 14-9 1-13 5-14 14-1-9-5-13-14-14 9-1 13-5 14-14z" fill="#FF5B37" stroke="#16121F" strokeWidth="3" />
      <circle cx="52" cy="120" r="10" fill="#C8F560" stroke="#16121F" strokeWidth="3" />
    </svg>
  );
}

export function EmptyBellArt({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 240 180" className={cn("h-auto w-44", className)} aria-hidden="true">
      <ellipse cx="120" cy="164" rx="60" ry="8" fill="currentColor" opacity="0.08" />
      <path d="M80 128V88a40 40 0 0180 0v40l12 14H68z" fill="#C8F560" stroke="#16121F" strokeWidth="4" strokeLinejoin="round" />
      <circle cx="120" cy="152" r="10" fill="#FF5B37" stroke="#16121F" strokeWidth="4" />
      <path d="M104 98q8-9 16 0" fill="none" stroke="#16121F" strokeWidth="5" strokeLinecap="round" />
      <circle cx="138" cy="95" r="5" fill="#16121F" />
    </svg>
  );
}

export function EmptyState({ art, title, body, children }: { art: React.ReactNode; title: string; body: string; children?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center px-6 py-12 text-center">
      {art}
      <h2 className="mt-6 text-2xl font-extrabold text-balance">{title}</h2>
      <p className="mt-2 max-w-sm text-muted text-pretty">{body}</p>
      {children ? <div className="mt-6 flex flex-wrap justify-center gap-3">{children}</div> : null}
    </div>
  );
}

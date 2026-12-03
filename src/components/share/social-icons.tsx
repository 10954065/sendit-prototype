import { cn } from "@/lib/utils";
import { SOCIAL_PATHS, type SocialNetwork } from "./social-paths";

/** Official brand colours, per each platform's brand resources. */
export const SOCIAL_BRANDS: Record<SocialNetwork, { label: string; background: string; foreground: string }> = {
  whatsapp: { label: "WhatsApp", background: "#25D366", foreground: "#FFFFFF" },
  instagram: {
    label: "Instagram",
    background: "radial-gradient(circle at 30% 107%, #FDF497 0%, #FDF497 5%, #FD5949 45%, #D6249F 60%, #285AEB 90%)",
    foreground: "#FFFFFF",
  },
  snapchat: { label: "Snapchat", background: "#FFFC00", foreground: "#000000" },
  tiktok: { label: "TikTok", background: "#000000", foreground: "#FFFFFF" },
  x: { label: "X", background: "#000000", foreground: "#FFFFFF" },
  facebook: { label: "Facebook", background: "#0866FF", foreground: "#FFFFFF" },
  telegram: { label: "Telegram", background: "#26A5E4", foreground: "#FFFFFF" },
};

export function SocialGlyph({ network, className }: { network: SocialNetwork; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={cn("size-6 shrink-0", className)} fill="currentColor" aria-hidden="true">
      <path d={SOCIAL_PATHS[network]} />
    </svg>
  );
}

/** The round, brand-coloured logo bubble. */
export function SocialBadge({ network, size = 52, className }: { network: SocialNetwork; size?: number; className?: string }) {
  const brand = SOCIAL_BRANDS[network];
  return (
    <span
      className={cn("inline-flex shrink-0 items-center justify-center rounded-full ring-2 ring-ink/10", className)}
      style={{ width: size, height: size, background: brand.background, color: brand.foreground }}
      aria-hidden="true"
    >
      <SocialGlyph network={network} className="size-[50%]" />
    </span>
  );
}

const tileClass =
  "group flex min-h-[76px] min-w-0 flex-col items-center gap-1.5 rounded-2xl px-0 py-1 text-center text-[11px] font-bold leading-tight transition-transform active:scale-95 focus-visible:outline-offset-2 sm:text-xs";

interface SocialTileProps {
  network: SocialNetwork;
  /** Visible label (defaults to the platform name). */
  label?: string;
  /** Accessible name, e.g. "Share on WhatsApp". */
  ariaLabel?: string;
  href?: string;
  onClick?: () => void;
  testId?: string;
  size?: number;
  className?: string;
}

/** A tappable logo + label, as a link (opens the platform) or a button (export flow). */
export function SocialTile({ network, label, ariaLabel, href, onClick, testId, size = 52, className }: SocialTileProps) {
  const text = label ?? SOCIAL_BRANDS[network].label;
  const content = (
    <>
      <SocialBadge network={network} size={size} className="transition-transform group-hover:-translate-y-0.5" />
      <span className="line-clamp-2 w-full break-words">{text}</span>
    </>
  );
  if (href) {
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" onClick={onClick} aria-label={ariaLabel ?? `Share on ${SOCIAL_BRANDS[network].label}`} data-testid={testId} className={cn(tileClass, className)}>
        {content}
      </a>
    );
  }
  return (
    <button type="button" onClick={onClick} aria-label={ariaLabel ?? `Share on ${SOCIAL_BRANDS[network].label}`} data-testid={testId} className={cn(tileClass, className)}>
      {content}
    </button>
  );
}

/** Same footprint as SocialTile, for non-brand actions (save, copy, more). */
type ActionTileProps = { icon: React.ReactNode; label: string; testId?: string; className?: string } & (
  | { onClick: () => void; href?: undefined }
  | { href: string; onClick?: () => void }
);

/** A non-brand share action (save, messages…). Renders a link when given `href`, else a button. */
export function ActionTile({ icon, label, onClick, href, testId, className }: ActionTileProps) {
  const inner = (
    <>
      <span className="inline-flex size-[52px] shrink-0 items-center justify-center rounded-full bg-ink text-bg ring-2 ring-ink/10 transition-transform group-hover:-translate-y-0.5" aria-hidden="true">
        {icon}
      </span>
      <span className="line-clamp-2 w-full break-words">{label}</span>
    </>
  );
  if (href) {
    return <a href={href} onClick={onClick} data-testid={testId} className={cn(tileClass, className)}>{inner}</a>;
  }
  return <button type="button" onClick={onClick} data-testid={testId} className={cn(tileClass, className)}>{inner}</button>;
}

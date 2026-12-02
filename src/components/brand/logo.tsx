import { cn } from "@/lib/utils";
import { MARK } from "./mark-paths";
import { WORDMARK_HEIGHT, WORDMARK_PATH, WORDMARK_WIDTH } from "./wordmark-path";

export function LogoMark({ size = 40, animated = false, className, title }: { size?: number; animated?: boolean; className?: string; title?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${MARK.size} ${MARK.size}`}
      className={cn("shrink-0", className)}
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
    >
      <rect width={MARK.size} height={MARK.size} rx={MARK.radius} fill="#FF5B37" />
      <path d={MARK.bubble} fill="#FFF6EA" />
      <path d={MARK.closedEye} fill="none" stroke="#16121F" strokeWidth={26} strokeLinecap="round" />
      <circle className={animated ? "animate-wink" : undefined} cx={MARK.openEye.cx} cy={MARK.openEye.cy} r={MARK.openEye.r} fill="#16121F" />
      <path d={MARK.smile} fill="none" stroke="#16121F" strokeWidth={20} strokeLinecap="round" />
      <path className={animated ? "animate-sparkle" : undefined} d={MARK.sparkle} fill="#C8F560" />
    </svg>
  );
}

export function Wordmark({ height = 24, className }: { height?: number; className?: string }) {
  const width = (WORDMARK_WIDTH / WORDMARK_HEIGHT) * height;
  return (
    <svg width={width} height={height} viewBox={`0 0 ${WORDMARK_WIDTH} ${WORDMARK_HEIGHT}`} className={cn("shrink-0 fill-current", className)} aria-hidden="true">
      <path d={WORDMARK_PATH} />
    </svg>
  );
}

export function Logo({ size = 36, className }: { size?: number; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2 text-ink", className)}>
      <LogoMark size={size} />
      <Wordmark height={Math.round(size * 0.6)} />
      <span className="sr-only">Lowkie</span>
    </span>
  );
}

export function BrandLoader({ label = "Loading" }: { label?: string }) {
  return (
    <div role="status" aria-label={label} className="flex min-h-[50dvh] flex-col items-center justify-center gap-4">
      <LogoMark size={72} animated className="animate-bob" />
      <span className="text-sm font-semibold text-muted">{label}…</span>
    </div>
  );
}

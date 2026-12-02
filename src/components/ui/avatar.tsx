import { cn, initials } from "@/lib/utils";

const palette = ["bg-coral", "bg-lime", "bg-violet text-white", "bg-[#FFD23F]", "bg-[#00C2A8]"];

function pick(seed: string): string {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  return palette[h % palette.length] ?? "bg-coral";
}

export function Avatar({ src, name, size = 48, className }: { src: string | null; name: string; size?: number; className?: string }) {
  const style = { width: size, height: size, fontSize: Math.max(12, size * 0.38) };
  if (src) {
    // eslint-disable-next-line @next/next/no-img-element -- served from our own API with cache headers
    return <img src={src} alt="" width={size} height={size} style={style} className={cn("shrink-0 rounded-full border-2 border-ink object-cover", className)} />;
  }
  return (
    <span aria-hidden="true" style={style} className={cn("inline-flex shrink-0 items-center justify-center rounded-full border-2 border-ink font-display font-extrabold text-[#16121F]", pick(name), className)}>
      {initials(name)}
    </span>
  );
}

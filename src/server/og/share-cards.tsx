import "server-only";
import { ImageResponse } from "next/og";
import { MARK } from "@/components/brand/mark-paths";
import { getStoryTheme } from "@/lib/story-card/themes";

/**
 * Images other apps show for a Lowkie link: the 1200×630 link preview (WhatsApp, iMessage,
 * X, Facebook, Telegram) and the Snapchat sticker. Snapchat's web share asks for a 400×400
 * transparent PNG under 1MB (https://developers.snap.com/snap-kit/creative-kit/web).
 */

export const STICKER_SIZE = 400;
const INK = "#16121F";
const CREAM = "#FFF6EA";
const ORANGE = "#FF5B37";

export function clip(s: string, n: number): string {
  const t = s.trim().replace(/\s+/g, " ");
  return t.length > n ? `${t.slice(0, n - 1).trimEnd()}…` : t;
}

function themeBackground(themeId: string): string {
  const theme = getStoryTheme(themeId);
  return theme.background.kind === "solid"
    ? theme.background.color
    : `linear-gradient(135deg, ${theme.background.stops.map(([o, c]) => `${c} ${Math.round(o * 100)}%`).join(", ")})`;
}

export function LowkieMark({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox={`0 0 ${MARK.size} ${MARK.size}`}>
      <rect width={MARK.size} height={MARK.size} rx={MARK.radius} fill={ORANGE} />
      <path d={MARK.bubble} fill={CREAM} />
      <path d={MARK.closedEye} stroke={INK} strokeWidth={22} strokeLinecap="round" fill="none" />
      <circle cx={MARK.openEye.cx} cy={MARK.openEye.cy} r={MARK.openEye.r} fill={INK} />
      <path d={MARK.smile} stroke={INK} strokeWidth={22} strokeLinecap="round" fill="none" />
    </svg>
  );
}

/** Bigger type for short text, smaller for long, so cards never overflow. */
function fitSize(text: string, steps: Array<[number, number]>, fallback: number): number {
  for (const [maxChars, size] of steps) if (text.length <= maxChars) return size;
  return fallback;
}

export interface ShareCardContent {
  /** Small line at the top, e.g. "ANONYMOUS REPLY" or "@AMA ASKS". */
  kicker: string;
  /** Muted context above the main text (the question a reply answers). */
  context?: string | null;
  /** The main text: the reply, the post, or the profile prompt. */
  main: string;
  /** Who it belongs to, e.g. "@ama". */
  handle: string;
  themeId?: string;
}

/** 1200×630 link preview: theme background, the content card, and a call to action. */
export function linkPreviewImage(c: ShareCardContent, cta: string, host: string): ImageResponse {
  const main = clip(c.main, 160);
  const context = c.context ? clip(c.context, 90) : null;
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "center", padding: "48px 80px", background: themeBackground(c.themeId ?? "gradient"), fontFamily: "sans-serif" }}>
        <div style={{ display: "flex", flexDirection: "column", width: "100%", maxWidth: 980, background: CREAM, color: INK, borderRadius: 40, padding: "34px 44px", boxShadow: "0 24px 60px rgba(22,18,31,0.28)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <LowkieMark size={44} />
            <div style={{ display: "flex", fontSize: 24, fontWeight: 800, letterSpacing: 3, color: ORANGE }}>{c.kicker.toUpperCase()}</div>
          </div>
          {context ? <div style={{ display: "flex", fontSize: 28, fontWeight: 600, marginTop: 16, opacity: 0.62 }}>{context}</div> : null}
          <div style={{ display: "flex", fontSize: fitSize(main, [[40, 64], [80, 52], [120, 44]], 38), fontWeight: 800, marginTop: context ? 10 : 18, lineHeight: 1.15 }}>{main}</div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 18, marginTop: 30 }}>
          <div style={{ display: "flex", background: INK, color: CREAM, borderRadius: 999, padding: "14px 30px", fontSize: 28, fontWeight: 800 }}>{cta}</div>
          <div style={{ display: "flex", fontSize: 24, fontWeight: 700, color: CREAM, opacity: 0.9 }}>{`${c.handle} · ${host}`}</div>
        </div>
      </div>
    ),
    { width: 1200, height: 630, headers: { "Cache-Control": "public, max-age=300, s-maxage=600, stale-while-revalidate=86400" } },
  );
}

/**
 * Snapchat sticker: a post-style card (like the X card Snapchat shows for tweets) on a
 * transparent 400×400 canvas. Snapchat adds the tappable "Lowkie ›" link pill under it.
 */
export function stickerImage(c: ShareCardContent): ImageResponse {
  const main = clip(c.main, 150);
  const context = c.context ? clip(c.context, 70) : null;
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "sans-serif" }}>
        <div style={{ display: "flex", flexDirection: "column", width: 372, background: "#FFFFFF", color: INK, borderRadius: 26, padding: "18px 20px 20px", boxShadow: "0 6px 18px rgba(22,18,31,0.22)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <LowkieMark size={34} />
            <div style={{ display: "flex", flexDirection: "column", flex: 1 }}>
              <div style={{ display: "flex", fontSize: 17, fontWeight: 800 }}>Lowkie</div>
              <div style={{ display: "flex", fontSize: 14, fontWeight: 600, color: "#6B6477" }}>{c.handle}</div>
            </div>
            <div style={{ display: "flex", fontSize: 12, fontWeight: 800, letterSpacing: 1.5, color: ORANGE }}>{c.kicker.toUpperCase()}</div>
          </div>
          {context ? <div style={{ display: "flex", fontSize: 15, fontWeight: 600, color: "#6B6477", marginTop: 12 }}>{context}</div> : null}
          <div style={{ display: "flex", fontSize: fitSize(main, [[40, 26], [80, 21], [120, 18]], 16), fontWeight: 700, marginTop: context ? 6 : 12, lineHeight: 1.25 }}>{main}</div>
        </div>
      </div>
    ),
    { width: STICKER_SIZE, height: STICKER_SIZE, headers: { "Cache-Control": "public, max-age=300, s-maxage=600, stale-while-revalidate=86400" } },
  );
}

import "server-only";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { MARK } from "@/components/brand/mark-paths";
import { getStoryTheme, STORY_THEME_IDS, type StoryThemeId } from "@/lib/story-card/themes";

/**
 * Images other apps show for a Lowkie link: the 1200×630 link preview (WhatsApp, iMessage,
 * X, Facebook, Telegram) and the Snapchat sticker (https://developers.snap.com/snap-kit/creative-kit/web).
 *
 * Snapchat's docs suggest 400×400, but Snapchat draws a sticker at its pixel size, which is
 * only about a third of a modern phone's width. We send 1080×1080 (still well under the 1MB
 * limit) so the card lands big, like a post shared from X.
 */

export const STICKER_SIZE = 1080;
const INK = "#16121F";
const CREAM = "#FFF6EA";
const ORANGE = "#FF5B37";
const DISPLAY = "Bricolage Grotesque";

type FontOption = { name: string; data: ArrayBuffer; weight: 600 | 800; style: "normal" };
let fontsPromise: Promise<FontOption[]> | null = null;

/** The app's display font (OFL, bundled in ./fonts), loaded once per server instance. */
function loadFonts(): Promise<FontOption[]> {
  fontsPromise ??= Promise.all(
    ([600, 800] as const).map(async (weight) => {
      const file = await readFile(join(process.cwd(), "src/server/og/fonts", `bricolage-grotesque-latin-${weight}-normal.woff`));
      return { name: DISPLAY, data: file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength) as ArrayBuffer, weight, style: "normal" as const };
    }),
  ).catch((e: unknown) => {
    fontsPromise = null; // retry next time rather than caching the failure
    throw e;
  });
  return fontsPromise;
}

/** Falls back to the default font if the bundled one can't be read, so images never break. */
async function fontsOrDefault(): Promise<FontOption[] | undefined> {
  try {
    return await loadFonts();
  } catch {
    return undefined;
  }
}

export function clip(s: string, n: number): string {
  const t = s.trim().replace(/\s+/g, " ");
  return t.length > n ? `${t.slice(0, n - 1).trimEnd()}…` : t;
}

/** Only known story themes; anything else falls back to the default. */
export function safeThemeId(value: string | null | undefined): StoryThemeId {
  return value && (STORY_THEME_IDS as readonly string[]).includes(value) ? (value as StoryThemeId) : "gradient";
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
export async function linkPreviewImage(c: ShareCardContent, cta: string, host: string): Promise<ImageResponse> {
  const main = clip(c.main, 160);
  const context = c.context ? clip(c.context, 90) : null;
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "center", padding: "48px 80px", background: themeBackground(c.themeId ?? "gradient"), fontFamily: DISPLAY }}>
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
          <div style={{ display: "flex", fontSize: 24, fontWeight: 600, color: CREAM, opacity: 0.9 }}>{`${c.handle} · ${host}`}</div>
        </div>
      </div>
    ),
    { width: 1200, height: 630, fonts: await fontsOrDefault(), headers: { "Cache-Control": "public, max-age=300, s-maxage=600, stale-while-revalidate=86400" } },
  );
}

const HEART = "M12 21s-7.5-4.6-10-9.3C.4 8.6 2.1 4.5 6 4.5c2.3 0 3.7 1.3 4.5 2.6h3C14.3 5.8 15.7 4.5 18 4.5c3.9 0 5.6 4.1 4 7.2C19.5 16.4 12 21 12 21z";

/** A light take on each theme's story decoration, at fixed spots so the sticker is stable. */
function Decorations({ kind, colors }: { kind: string; colors: readonly string[] }) {
  const c = (i: number) => colors[i % Math.max(1, colors.length)] ?? "rgba(255,255,255,0.18)";
  const abs = (style: Record<string, string | number>) => ({ position: "absolute" as const, display: "flex", ...style });
  if (kind === "blobs") {
    return (
      <>
        <div style={abs({ right: -160, top: -160, width: 560, height: 560, borderRadius: 999, background: c(0) })} />
        <div style={abs({ left: -140, bottom: -180, width: 480, height: 480, borderRadius: 999, background: c(1) })} />
      </>
    );
  }
  if (kind === "confetti") {
    const dots: Array<[number, number, number]> = [[80, 120, 26], [900, 90, 20], [960, 420, 30], [60, 560, 22], [880, 860, 26], [180, 930, 18], [520, 60, 16], [600, 980, 22]];
    return <>{dots.map(([x, y, s], i) => <div key={i} style={abs({ left: x, top: y, width: s, height: s, borderRadius: i % 2 ? 6 : 999, background: c(i), transform: `rotate(${i * 23}deg)` })} />)}</>;
  }
  if (kind === "hearts" || kind === "sparkles") {
    const spots: Array<[number, number, number]> = [[70, 90, 90], [900, 120, 70], [930, 820, 100], [90, 860, 70], [520, 40, 50]];
    return (
      <>
        {spots.map(([x, y, s], i) => (
          <svg key={i} width={s} height={s} viewBox={kind === "hearts" ? "0 0 24 24" : `0 0 ${MARK.size} ${MARK.size}`} style={abs({ left: x, top: y })}>
            <path d={kind === "hearts" ? HEART : MARK.sparkle} fill={c(i)} />
          </svg>
        ))}
      </>
    );
  }
  if (kind === "grid") {
    return <>{[180, 360, 540, 720, 900].flatMap((p, i) => [<div key={`v${i}`} style={abs({ left: p, top: 0, width: 3, height: 1080, background: c(0) })} />, <div key={`h${i}`} style={abs({ top: p, left: 0, height: 3, width: 1080, background: c(0) })} />])}</>;
  }
  if (kind === "stripes") {
    return <>{[-200, 100, 400, 700, 1000].map((x, i) => <div key={i} style={abs({ left: x, top: -300, width: 90, height: 1700, background: c(i), transform: "rotate(28deg)" })} />)}</>;
  }
  return null;
}

/**
 * Snapchat sticker: the story design from the app, as a big square. The chosen style's
 * background and decorations, the Lowkie logo, and the same reply card the app draws
 * (theme colours, the question faded, the reply big and bold). Snapchat puts its tappable
 * link pill under it.
 */
export async function stickerImage(c: ShareCardContent): Promise<ImageResponse> {
  const theme = getStoryTheme(safeThemeId(c.themeId));
  const main = clip(c.main, 260);
  const context = c.context ? clip(c.context, 110) : null;
  const mainSize = fitSize(main, [[30, 92], [60, 80], [100, 68], [150, 58], [200, 50]], 44);
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: DISPLAY }}>
        <div style={{ position: "relative", display: "flex", flexDirection: "column", justifyContent: "space-between", width: 1040, height: 1040, borderRadius: 84, overflow: "hidden", background: themeBackground(theme.id), padding: "56px 60px 52px", boxShadow: "0 14px 36px rgba(22,18,31,0.35)" }}>
          <Decorations kind={theme.decoration} colors={theme.decorationColors} />
          <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
            <LowkieMark size={64} />
            <div style={{ display: "flex", fontSize: 46, fontWeight: 800, color: theme.brand.text }}>lowkie</div>
          </div>
          <div style={{ display: "flex", flexDirection: "column", background: theme.card.fill, color: theme.card.text, borderRadius: 56, padding: "48px 56px 54px", boxShadow: "0 18px 40px rgba(22,18,31,0.25)" }}>
            <div style={{ display: "flex", fontSize: 32, fontWeight: 800, letterSpacing: 2, color: theme.card.label }}>{c.kicker.toUpperCase()}</div>
            {context ? <div style={{ display: "flex", fontSize: 38, fontWeight: 600, marginTop: 18, lineHeight: 1.25, opacity: 0.7 }}>{context}</div> : null}
            <div style={{ display: "flex", fontSize: mainSize, fontWeight: 800, marginTop: context ? 16 : 22, lineHeight: 1.15 }}>{main}</div>
          </div>
          <div style={{ display: "flex", fontSize: 34, fontWeight: 600, color: theme.brand.text, opacity: 0.92 }}>{c.handle}</div>
        </div>
      </div>
    ),
    { width: STICKER_SIZE, height: STICKER_SIZE, fonts: await fontsOrDefault(), headers: { "Cache-Control": "public, max-age=300, s-maxage=600, stale-while-revalidate=86400" } },
  );
}

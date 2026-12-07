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

const LINK_CACHE = { "Cache-Control": "public, max-age=300, s-maxage=600, stale-while-revalidate=86400" };
const LIME = "#C8F560";

/**
 * Profile photos are stored as WebP, which the image renderer can't draw. Convert a small
 * copy to PNG for the preview. Any problem just means the initial-letter fallback is shown.
 */
export async function avatarDataUri(bytes: Uint8Array | null | undefined): Promise<string | null> {
  if (!bytes || bytes.byteLength === 0) return null;
  try {
    const { default: sharp } = await import("sharp");
    const png = await sharp(bytes).resize(220, 220, { fit: "cover" }).png().toBuffer();
    return `data:image/png;base64,${png.toString("base64")}`;
  } catch {
    return null;
  }
}

export interface ProfilePreview {
  displayName: string;
  username: string;
  /** The question on their link, e.g. "Send me an anonymous message". */
  prompt: string;
  avatar: string | null;
}

/**
 * The card people see when someone shares their Lowkie send link: their photo and name,
 * their question on a big card, and a fake "type something" box, so it reads as
 * "tap here and you can answer, anonymously". Everything important sits in the middle,
 * because WhatsApp sometimes shows only a centre square crop.
 */
export async function profilePreviewImage(p: ProfilePreview, host: string): Promise<ImageResponse> {
  const prompt = clip(p.prompt, 90);
  const name = clip(p.displayName, 28);
  const initial = (p.displayName.trim()[0] ?? p.username[0] ?? "L").toUpperCase();
  return new ImageResponse(
    (
      <div style={{ position: "relative", width: "100%", height: "100%", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", background: themeBackground("gradient"), fontFamily: DISPLAY, overflow: "hidden" }}>
        <div style={{ position: "absolute", display: "flex", right: -150, top: -170, width: 460, height: 460, borderRadius: 999, background: "rgba(255,246,234,0.16)" }} />
        <div style={{ position: "absolute", display: "flex", left: -130, bottom: -190, width: 420, height: 420, borderRadius: 999, background: "rgba(255,246,234,0.14)" }} />
        <div style={{ position: "absolute", left: 44, top: 38, display: "flex", alignItems: "center", gap: 12 }}>
          <LowkieMark size={46} />
          <div style={{ display: "flex", fontSize: 34, fontWeight: 800, color: CREAM }}>lowkie</div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", width: 760, background: CREAM, color: INK, borderRadius: 44, border: `4px solid ${INK}`, padding: "30px 40px 32px", boxShadow: `0 12px 0 ${INK}`, transform: "rotate(-1.5deg)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
            {p.avatar ? (
              // eslint-disable-next-line @next/next/no-img-element -- rendered by the OG image renderer, not the browser
              <img src={p.avatar} width={84} height={84} alt="" style={{ borderRadius: 999, border: `4px solid ${INK}` }} />
            ) : (
              <div style={{ display: "flex", alignItems: "center", justifyContent: "center", width: 84, height: 84, borderRadius: 999, border: `4px solid ${INK}`, background: LIME, fontSize: 42, fontWeight: 800 }}>{initial}</div>
            )}
            <div style={{ display: "flex", flexDirection: "column" }}>
              <div style={{ display: "flex", fontSize: 36, fontWeight: 800, lineHeight: 1.1 }}>{name}</div>
              <div style={{ display: "flex", fontSize: 24, fontWeight: 600, opacity: 0.6 }}>{`@${p.username}`}</div>
            </div>
          </div>
          <div style={{ display: "flex", fontSize: fitSize(prompt, [[34, 58], [60, 48], [90, 40]], 36), fontWeight: 800, lineHeight: 1.12, marginTop: 22 }}>{prompt}</div>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginTop: 24, background: "#FFFFFF", border: `3px solid rgba(22,18,31,0.15)`, borderRadius: 999, padding: "10px 10px 10px 28px" }}>
            <div style={{ display: "flex", fontSize: 26, fontWeight: 600, opacity: 0.45 }}>Type something lowkie… 🤫</div>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "center", width: 56, height: 56, borderRadius: 999, background: ORANGE, border: `3px solid ${INK}`, fontSize: 30, fontWeight: 800 }}>↑</div>
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 16, marginTop: 34 }}>
          <div style={{ display: "flex", background: INK, color: CREAM, borderRadius: 999, padding: "13px 28px", fontSize: 27, fontWeight: 800 }}>Send anonymously 👀</div>
          <div style={{ display: "flex", fontSize: 25, fontWeight: 600, color: CREAM }}>{`${host}/send/${p.username}`}</div>
        </div>
      </div>
    ),
    { width: 1200, height: 630, fonts: await fontsOrDefault(), headers: LINK_CACHE },
  );
}

/** A sample message card for the home preview (fixed copy, nothing from real users). */
function SampleCard({ kicker, text, tilt, fill, style }: { kicker: string; text: string; tilt: number; fill: string; style: Record<string, string | number> }) {
  return (
    <div style={{ position: "absolute", display: "flex", flexDirection: "column", width: 270, background: fill, color: INK, borderRadius: 30, border: `4px solid ${INK}`, padding: "20px 24px", boxShadow: `0 8px 0 ${INK}`, transform: `rotate(${tilt}deg)`, ...style }}>
      <div style={{ display: "flex", fontSize: 17, fontWeight: 800, letterSpacing: 2 }}>{kicker}</div>
      <div style={{ display: "flex", fontSize: 27, fontWeight: 800, lineHeight: 1.15, marginTop: 8 }}>{text}</div>
    </div>
  );
}

/** Preview for lowkie.link itself and any page without its own image. */
export async function sitePreviewImage(host: string): Promise<ImageResponse> {
  return new ImageResponse(
    (
      <div style={{ position: "relative", width: "100%", height: "100%", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", background: INK, fontFamily: DISPLAY, overflow: "hidden" }}>
        <div style={{ position: "absolute", display: "flex", right: -230, top: -250, width: 520, height: 520, borderRadius: 999, background: ORANGE }} />
        <div style={{ position: "absolute", display: "flex", left: -150, bottom: -220, width: 460, height: 460, borderRadius: 999, background: LIME }} />
        <SampleCard kicker="NEW MESSAGE 👀" text="ngl your laugh is contagious" tilt={-8} fill={CREAM} style={{ left: 28, top: 26 }} />
        <SampleCard kicker="ANSWERED ✅" text="okay who sent this 😭" tilt={7} fill={LIME} style={{ right: 34, bottom: 34 }} />

        <div style={{ display: "flex", alignItems: "center", gap: 22, marginTop: 20 }}>
          <LowkieMark size={124} />
          <div style={{ display: "flex", fontSize: 150, fontWeight: 800, color: CREAM, letterSpacing: -5, lineHeight: 1 }}>lowkie</div>
        </div>
        <div style={{ display: "flex", fontSize: 50, fontWeight: 800, color: CREAM, marginTop: 22 }}>Say it lowkie. Answer it loud.</div>
        <div style={{ display: "flex", fontSize: 28, fontWeight: 600, color: CREAM, opacity: 0.72, marginTop: 10 }}>Anonymous messages from your people, turned into stories.</div>
        <div style={{ display: "flex", alignItems: "center", gap: 14, marginTop: 30 }}>
          <div style={{ display: "flex", background: ORANGE, color: INK, border: `3px solid ${CREAM}`, borderRadius: 999, padding: "12px 28px", fontSize: 27, fontWeight: 800 }}>Get your link</div>
          <div style={{ display: "flex", fontSize: 27, fontWeight: 600, color: CREAM }}>{host}</div>
        </div>
      </div>
    ),
    { width: 1200, height: 630, fonts: await fontsOrDefault(), headers: { "Cache-Control": "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800" } },
  );
}

export interface ConversationContent {
  /** The owner's post the reply came in on, if any. */
  post: string | null;
  /** The anonymous reply. */
  reply: string;
  /** The owner's answer. */
  answer: string;
  username: string;
  themeId?: string;
}

/**
 * The whole conversation as a little chat, every part at full strength: the post in a dark
 * pill, the anonymous reply in a cream bubble, the answer in a bold coral bubble. `scale`
 * sizes it for the 1200×630 link preview (1) or the 1080 square Snapchat sticker (bigger).
 */
function ConversationChat({ c, scale, width }: { c: ConversationContent; scale: number; width: number }) {
  const px = (n: number) => Math.round(n * scale);
  const post = c.post ? clip(c.post, 70) : null;
  const reply = clip(c.reply, 140);
  const answer = clip(c.answer, 160);
  const bubble = { display: "flex", flexDirection: "column" as const, border: `${px(4)}px solid ${INK}`, padding: `${px(16)}px ${px(24)}px ${px(18)}px`, boxShadow: `0 ${px(6)}px 0 ${INK}` };
  const label = { display: "flex", fontSize: px(17), fontWeight: 800, letterSpacing: px(2) };
  return (
    <div style={{ display: "flex", flexDirection: "column", width }}>
      {post ? (
        <div style={{ display: "flex", alignSelf: "center", alignItems: "center", gap: px(12), background: INK, color: CREAM, borderRadius: 999, border: `${px(3)}px solid ${CREAM}`, padding: `${px(10)}px ${px(26)}px`, maxWidth: width }}>
          <div style={{ display: "flex", fontSize: px(17), fontWeight: 800, letterSpacing: px(2), color: LIME }}>{`@${c.username.toUpperCase()}'S POST`}</div>
          <div style={{ display: "flex", fontSize: px(fitSize(post, [[24, 32], [45, 28]], 24)), fontWeight: 800 }}>{post}</div>
        </div>
      ) : null}
      <div style={{ ...bubble, alignSelf: "flex-start", maxWidth: Math.round(width * 0.8), marginTop: px(post ? 18 : 0), background: CREAM, color: INK, borderRadius: `${px(30)}px ${px(30)}px ${px(30)}px ${px(8)}px` }}>
        <div style={{ ...label, color: ORANGE }}>ANONYMOUS REPLY 👀</div>
        <div style={{ display: "flex", fontSize: px(fitSize(reply, [[30, 38], [70, 32], [110, 28]], 25)), fontWeight: 800, lineHeight: 1.18, marginTop: px(6) }}>{reply}</div>
      </div>
      <div style={{ ...bubble, alignSelf: "flex-end", maxWidth: Math.round(width * 0.86), marginTop: px(16), background: ORANGE, color: INK, borderRadius: `${px(30)}px ${px(30)}px ${px(8)}px ${px(30)}px` }}>
        <div style={{ ...label }}>{`@${c.username.toUpperCase()} REPLIED`}</div>
        <div style={{ display: "flex", fontSize: px(fitSize(answer, [[30, 46], [70, 38], [120, 32]], 28)), fontWeight: 800, lineHeight: 1.15, marginTop: px(6) }}>{answer}</div>
      </div>
    </div>
  );
}

/** 1200×630 link preview of a shared conversation. */
export async function conversationPreviewImage(c: ConversationContent, cta: string, host: string): Promise<ImageResponse> {
  return new ImageResponse(
    (
      <div style={{ position: "relative", width: "100%", height: "100%", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", background: themeBackground(c.themeId ?? "gradient"), fontFamily: DISPLAY, overflow: "hidden" }}>
        <ConversationChat c={c} scale={1.25} width={1040} />
        <div style={{ display: "flex", alignItems: "center", gap: 16, marginTop: 22 }}>
          <div style={{ display: "flex", background: INK, color: CREAM, borderRadius: 999, padding: "12px 26px", fontSize: 25, fontWeight: 800 }}>{cta}</div>
          <LowkieMark size={36} />
          <div style={{ display: "flex", fontSize: 24, fontWeight: 700, color: CREAM }}>{`${host}`}</div>
        </div>
      </div>
    ),
    { width: 1200, height: 630, fonts: await fontsOrDefault(), headers: LINK_CACHE },
  );
}

/** Snapchat sticker of a shared conversation, in the chosen style. */
export async function conversationStickerImage(c: ConversationContent): Promise<ImageResponse> {
  const theme = getStoryTheme(safeThemeId(c.themeId));
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: DISPLAY }}>
        <div style={{ position: "relative", display: "flex", flexDirection: "column", justifyContent: "space-between", alignItems: "center", width: 1040, height: 1040, borderRadius: 84, overflow: "hidden", background: themeBackground(theme.id), padding: "52px 56px 48px", boxShadow: "0 14px 36px rgba(22,18,31,0.35)" }}>
          <Decorations kind={theme.decoration} colors={theme.decorationColors} />
          <div style={{ display: "flex", alignSelf: "flex-start", alignItems: "center", gap: 16 }}>
            <LowkieMark size={60} />
            <div style={{ display: "flex", fontSize: 44, fontWeight: 800, color: theme.brand.text }}>lowkie</div>
          </div>
          <ConversationChat c={c} scale={1.45} width={928} />
          <div style={{ display: "flex", fontSize: 32, fontWeight: 600, color: theme.brand.text, opacity: 0.92 }}>{`@${c.username}`}</div>
        </div>
      </div>
    ),
    { width: STICKER_SIZE, height: STICKER_SIZE, fonts: await fontsOrDefault(), headers: LINK_CACHE },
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

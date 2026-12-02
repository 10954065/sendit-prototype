import { ImageResponse } from "next/og";
import sharp from "sharp";
import { findOpenPromptByCode } from "@/server/services/prompts";
import { getPublicPromptPhoto } from "@/server/services/post-photos";
import { getStoryTheme } from "@/lib/story-card/themes";
import { appUrl } from "@/server/env";
import { log } from "@/server/log";

const PHOTO_W = 440;
const PHOTO_H = 520;

/** The post photo as a JPEG data URI sized for the preview (Satori is happiest with JPEG/PNG). */
async function photoDataUri(code: string): Promise<string | null> {
  try {
    const photo = await getPublicPromptPhoto(code);
    if (!photo) return null;
    const jpeg = await sharp(photo.bytes).resize(PHOTO_W, PHOTO_H, { fit: "cover", position: "attention" }).jpeg({ quality: 82 }).toBuffer();
    return `data:image/jpeg;base64,${jpeg.toString("base64")}`;
  } catch (e) {
    log.error("og.prompt_photo_failed", e, { code });
    return null;
  }
}

/** Link-preview image for a post (WhatsApp, X, iMessage, Facebook unfurls). */
export async function GET(_req: Request, ctx: { params: Promise<{ code: string }> }) {
  const { code } = await ctx.params;
  const p = await findOpenPromptByCode(code.toLowerCase());
  const theme = getStoryTheme(p?.theme ?? "gradient");
  const bg = theme.background.kind === "solid" ? theme.background.color : `linear-gradient(135deg, ${theme.background.stops.map(([o, c]) => `${c} ${Math.round(o * 100)}%`).join(", ")})`;
  const text = (p?.text ?? "Send me an anonymous message").slice(0, 120);
  const photo = p?.photoUpdatedAt ? await photoDataUri(p.code) : null;
  const host = new URL(appUrl()).host;
  const label = p ? `@${p.username.toUpperCase()} ASKS` : "LOWKIE";

  const textBlock = (
    <div style={photo ? { display: "flex", flexDirection: "column", alignItems: "flex-start", flex: 1, minWidth: 0 } : { display: "flex", flexDirection: "column", alignItems: "center" }}>
      <div style={{ display: "flex", flexDirection: "column", background: theme.card.fill, color: theme.card.text, borderRadius: 40, padding: "36px 48px", maxWidth: photo ? 600 : 1000, alignItems: photo ? "flex-start" : "center" }}>
        <div style={{ fontSize: 24, fontWeight: 800, letterSpacing: 4, color: theme.card.label }}>{label}</div>
        <div style={{ fontSize: photo ? (text.length > 60 ? 40 : 52) : text.length > 60 ? 52 : 68, fontWeight: 800, marginTop: 12, textAlign: photo ? "left" : "center", lineHeight: 1.1 }}>{text}</div>
      </div>
      <div style={{ display: "flex", marginTop: 28, background: "#16121F", color: "#FFF6EA", borderRadius: 999, padding: "16px 32px", fontSize: 28, fontWeight: 800 }}>
        Reply anonymously on Lowkie 👀
      </div>
      <div style={{ display: "flex", marginTop: 16, fontSize: 24, fontWeight: 700, color: theme.brand.text, opacity: 0.85 }}>{host}</div>
    </div>
  );

  return new ImageResponse(
    photo ? (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", gap: 56, padding: "0 70px", background: bg, fontFamily: "sans-serif" }}>
        <div style={{ display: "flex", padding: 12, background: theme.card.fill, borderRadius: 36, transform: `rotate(${theme.photo.tilt}deg)`, boxShadow: "0 24px 60px rgba(22,18,31,0.35)" }}>
          {/* eslint-disable-next-line @next/next/no-img-element -- Satori renders plain <img> */}
          <img src={photo} width={PHOTO_W - 24} height={PHOTO_H - 24} alt="" style={{ borderRadius: 26, objectFit: "cover" }} />
        </div>
        {textBlock}
      </div>
    ) : (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "center", padding: 70, background: bg, fontFamily: "sans-serif" }}>
        {textBlock}
      </div>
    ),
    { width: 1200, height: 630, headers: { "Cache-Control": "public, max-age=300, s-maxage=600, stale-while-revalidate=86400" } },
  );
}

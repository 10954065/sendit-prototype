import { ImageResponse } from "next/og";
import { findOpenPromptByCode } from "@/server/services/prompts";
import { getStoryTheme } from "@/lib/story-card/themes";
import { appUrl } from "@/server/env";

/** Link-preview image for a post (WhatsApp, X, iMessage, Facebook unfurls). */
export async function GET(_req: Request, ctx: { params: Promise<{ code: string }> }) {
  const { code } = await ctx.params;
  const p = await findOpenPromptByCode(code.toLowerCase());
  const theme = getStoryTheme(p?.theme ?? "gradient");
  const bg = theme.background.kind === "solid" ? theme.background.color : `linear-gradient(135deg, ${theme.background.stops.map(([o, c]) => `${c} ${Math.round(o * 100)}%`).join(", ")})`;
  const text = (p?.text ?? "Send me an anonymous message").slice(0, 120);
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "center", padding: 70, background: bg, fontFamily: "sans-serif" }}>
        <div style={{ display: "flex", flexDirection: "column", background: theme.card.fill, color: theme.card.text, borderRadius: 40, padding: "40px 56px", maxWidth: 1000, alignItems: "center" }}>
          <div style={{ fontSize: 26, fontWeight: 800, letterSpacing: 4, color: theme.card.label }}>{p ? `@${p.username.toUpperCase()} ASKS` : "LOWKIE"}</div>
          <div style={{ fontSize: text.length > 60 ? 52 : 68, fontWeight: 800, marginTop: 14, textAlign: "center", lineHeight: 1.1 }}>{text}</div>
        </div>
        <div style={{ display: "flex", marginTop: 36, background: "#16121F", color: "#FFF6EA", borderRadius: 999, padding: "18px 36px", fontSize: 32, fontWeight: 800 }}>
          Reply anonymously on Lowkie 👀
        </div>
        <div style={{ display: "flex", marginTop: 18, fontSize: 26, fontWeight: 700, color: theme.brand.text, opacity: 0.85 }}>{new URL(appUrl()).host}</div>
      </div>
    ),
    { width: 1200, height: 630, headers: { "Cache-Control": "public, max-age=300, s-maxage=600, stale-while-revalidate=86400" } },
  );
}

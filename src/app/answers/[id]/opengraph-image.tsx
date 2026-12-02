import { ImageResponse } from "next/og";
import { getPublicAnswer } from "@/server/services/answers";
import { getStoryTheme } from "@/lib/story-card/themes";
import { appUrl } from "@/server/env";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "An anonymous message answered on Lowkie";

function clip(s: string, n: number) {
  return s.length > n ? `${s.slice(0, n - 1)}…` : s;
}

export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const a = await getPublicAnswer(id, null);
  const theme = getStoryTheme(a?.theme ?? "gradient");
  const bg = theme.background.kind === "solid" ? theme.background.color : `linear-gradient(135deg, ${theme.background.stops.map(([o, c]) => `${c} ${Math.round(o * 100)}%`).join(", ")})`;
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "center", padding: 64, background: bg, fontFamily: "sans-serif" }}>
        <div style={{ display: "flex", flexDirection: "column", background: theme.card.fill, color: theme.card.text, borderRadius: 32, padding: "28px 36px" }}>
          <div style={{ fontSize: 22, fontWeight: 800, letterSpacing: 3, color: theme.card.label }}>ANONYMOUS MESSAGE</div>
          <div style={{ fontSize: 38, fontWeight: 600, marginTop: 8 }}>{clip(a?.question ?? "Send me an anonymous message", 110)}</div>
        </div>
        <div style={{ fontSize: 54, fontWeight: 800, color: theme.answer.text, marginTop: 36, lineHeight: 1.15 }}>{clip(a?.body ?? "Lowkie", 120)}</div>
        <div style={{ display: "flex", marginTop: "auto", fontSize: 28, fontWeight: 700, color: theme.brand.text }}>
          {a ? `@${a.author.username} · ${new URL(appUrl()).host}` : new URL(appUrl()).host}
        </div>
      </div>
    ),
    size,
  );
}

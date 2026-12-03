import { ImageResponse } from "next/og";
import { findActiveProfileByUsername } from "@/server/services/profiles";
import { appUrl } from "@/server/env";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "Send me an anonymous message on Lowkie";

export default async function Image({ params }: { params: Promise<{ username: string }> }) {
  const { username } = await params;
  const p = await findActiveProfileByUsername(username);
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: "#16121F", padding: 72, fontFamily: "sans-serif", position: "relative" }}>
        <div style={{ position: "absolute", right: -120, top: -120, width: 520, height: 520, borderRadius: 999, background: "#FF5B37" }} />
        <div style={{ position: "absolute", left: -80, bottom: -140, width: 360, height: 360, borderRadius: 999, background: "#C8F560" }} />
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", color: "#FFF6EA", zIndex: 1 }}>
          <div style={{ fontSize: 34, fontWeight: 700, color: "#C8F560" }}>{p ? `@${p.username}` : "Lowkie"}</div>
          <div style={{ fontSize: 76, fontWeight: 800, lineHeight: 1.05, marginTop: 12, maxWidth: 900 }}>{p?.prompt ?? "Send me an anonymous message"}</div>
          <div style={{ marginTop: 40, display: "flex", background: "#FF5B37", color: "#16121F", borderRadius: 999, padding: "18px 34px", fontSize: 32, fontWeight: 800, alignSelf: "flex-start" }}>
            Send anonymously on Lowkie →
          </div>
          <div style={{ marginTop: 22, fontSize: 28, fontWeight: 700, color: "#FFF6EA", opacity: 0.75 }}>{`${new URL(appUrl()).host}${p ? `/send/${p.username}` : ""}`}</div>
        </div>
      </div>
    ),
    size,
  );
}

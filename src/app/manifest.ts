import type { MetadataRoute } from "next";
import { APP_DESCRIPTION, APP_NAME, APP_SHORT_NAME, BRAND_COLORS } from "@/lib/constants";

const SIZES = [48, 72, 96, 128, 144, 152, 192, 256, 384, 512];

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: APP_NAME,
    short_name: APP_SHORT_NAME,
    description: APP_DESCRIPTION,
    start_url: "/home?source=pwa",
    scope: "/",
    display: "standalone",
    display_override: ["standalone", "minimal-ui"],
    orientation: "portrait",
    background_color: BRAND_COLORS.cream,
    theme_color: BRAND_COLORS.coral,
    categories: ["social", "lifestyle", "entertainment"],
    lang: "en",
    dir: "ltr",
    prefer_related_applications: false,
    icons: [
      ...SIZES.map((s) => ({ src: `/icons/icon-${s}.png`, sizes: `${s}x${s}`, type: "image/png", purpose: "any" as const })),
      { src: "/icons/maskable-192.png", sizes: "192x192", type: "image/png", purpose: "maskable" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    screenshots: [
      { src: "/screenshots/mobile-home.png", sizes: "780x1688", type: "image/png", form_factor: "narrow", label: "Your Lowkie home with your anonymous link" },
      { src: "/screenshots/mobile-inbox.png", sizes: "780x1688", type: "image/png", form_factor: "narrow", label: "Anonymous messages in your inbox" },
      { src: "/screenshots/desktop-landing.png", sizes: "1440x900", type: "image/png", form_factor: "wide", label: "Lowkie on desktop" },
    ],
    shortcuts: [
      { name: "Inbox", short_name: "Inbox", url: "/inbox?source=shortcut", icons: [{ src: "/icons/icon-96.png", sizes: "96x96" }] },
      { name: "Share my link", short_name: "Share", url: "/home?share=1&source=shortcut", icons: [{ src: "/icons/icon-96.png", sizes: "96x96" }] },
      { name: "Discover answers", short_name: "Discover", url: "/answers?source=shortcut", icons: [{ src: "/icons/icon-96.png", sizes: "96x96" }] },
    ],
  };
}

import type { MetadataRoute } from "next";
import { publicAppUrl } from "@/lib/utils";

/**
 * Private areas are blocked. Send pages, post links (/p, /s) and preview images
 * stay crawlable so WhatsApp, X, Facebook etc. can build link previews; those
 * pages carry a noindex meta tag so they don't clutter search results.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/api/og/", "/api/avatar/"],
        disallow: ["/api/", "/admin", "/inbox", "/home", "/settings", "/notifications", "/onboarding", "/me", "/posts", "/forgot-password", "/reset-password", "/verify-email"],
      },
    ],
    sitemap: `${publicAppUrl()}/sitemap.xml`,
    host: publicAppUrl(),
  };
}

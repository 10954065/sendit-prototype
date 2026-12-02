import type { MetadataRoute } from "next";
import { publicAppUrl } from "@/lib/utils";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: ["/", "/u/", "/answers"], disallow: ["/api/", "/admin", "/inbox", "/home", "/settings", "/notifications", "/onboarding", "/me", "/posts", "/send/", "/p/"] }],
    sitemap: `${publicAppUrl()}/sitemap.xml`,
  };
}

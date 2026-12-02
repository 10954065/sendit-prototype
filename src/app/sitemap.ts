import type { MetadataRoute } from "next";
import { publicAppUrl } from "@/lib/utils";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = publicAppUrl();
  return ["", "/answers", "/register", "/login", "/privacy", "/terms", "/guidelines", "/help"].map((p) => ({ url: `${base}${p}`, changeFrequency: "weekly", priority: p === "" ? 1 : 0.6 }));
}

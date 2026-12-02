import type { MetadataRoute } from "next";
import { and, desc, eq, isNotNull, sql } from "drizzle-orm";
import { getDb } from "@/server/db";
import { answers, profiles } from "@/server/db/schema";
import { publicAppUrl } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const revalidate = 3600;

const STATIC_PAGES: Array<{ path: string; priority: number; changeFrequency: "daily" | "weekly" | "monthly" }> = [
  { path: "", priority: 1, changeFrequency: "daily" },
  { path: "/answers", priority: 0.8, changeFrequency: "daily" },
  { path: "/register", priority: 0.7, changeFrequency: "monthly" },
  { path: "/login", priority: 0.3, changeFrequency: "monthly" },
  { path: "/help", priority: 0.5, changeFrequency: "monthly" },
  { path: "/guidelines", priority: 0.4, changeFrequency: "monthly" },
  { path: "/privacy", priority: 0.3, changeFrequency: "monthly" },
  { path: "/terms", priority: 0.3, changeFrequency: "monthly" },
];

/** Static pages + public profiles that have public answers + public answers. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = publicAppUrl();
  const entries: MetadataRoute.Sitemap = STATIC_PAGES.map((p) => ({ url: `${base}${p.path}`, changeFrequency: p.changeFrequency, priority: p.priority }));
  try {
    const db = getDb();
    const publicFilter = and(eq(answers.visibility, "public"), eq(answers.status, "visible"), eq(profiles.status, "active"), eq(profiles.showPublicAnswers, true), isNotNull(answers.publishedAt));
    const [people, posts] = await Promise.all([
      db
        .select({ username: profiles.username, lastModified: sql<Date>`max(${answers.publishedAt})` })
        .from(profiles)
        .innerJoin(answers, eq(answers.userId, profiles.userId))
        .where(publicFilter)
        .groupBy(profiles.username)
        .orderBy(desc(sql`max(${answers.publishedAt})`))
        .limit(10_000),
      db
        .select({ id: answers.id, lastModified: answers.updatedAt })
        .from(answers)
        .innerJoin(profiles, eq(profiles.userId, answers.userId))
        .where(publicFilter)
        .orderBy(desc(answers.publishedAt))
        .limit(20_000),
    ]);
    for (const p of people) entries.push({ url: `${base}/u/${p.username}`, lastModified: new Date(p.lastModified), changeFrequency: "weekly", priority: 0.6 });
    for (const a of posts) entries.push({ url: `${base}/answers/${a.id}`, lastModified: a.lastModified, changeFrequency: "monthly", priority: 0.5 });
  } catch {
    // Database unavailable: still serve the static part of the sitemap.
  }
  return entries;
}

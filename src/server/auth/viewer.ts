import "server-only";
import { eq } from "drizzle-orm";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { getDb } from "@/server/db";
import { adminRoles, profiles } from "@/server/db/schema";
import { ApiError, forbidden, unauthorized } from "@/server/errors";
import { getAuth } from "./auth";

export type AdminRole = "admin" | "moderator";
export type Profile = typeof profiles.$inferSelect;

export interface Viewer {
  user: { id: string; email: string; name: string; emailVerified: boolean };
  profile: Profile | null;
  role: AdminRole | null;
}

/** Resolves the current session once per request (React cache). */
export const getViewer = cache(async (): Promise<Viewer | null> => {
  const session = await getAuth().api.getSession({ headers: await headers() });
  if (!session) return null;
  const db = getDb();
  const [profile, role] = await Promise.all([
    db.query.profiles.findFirst({ where: eq(profiles.userId, session.user.id) }),
    db.query.adminRoles.findFirst({ where: eq(adminRoles.userId, session.user.id) }),
  ]);
  if (profile?.status === "banned") return null;
  return {
    user: {
      id: session.user.id,
      email: session.user.email,
      name: session.user.name,
      emailVerified: session.user.emailVerified,
    },
    profile: profile ?? null,
    role: role?.role ?? null,
  };
});

export interface ActiveViewer extends Viewer {
  profile: Profile;
}

// ─── Route-handler guards (throw ApiError) ──────────────────────────────────
export async function requireApiViewer(): Promise<Viewer> {
  const viewer = await getViewer();
  if (!viewer) throw unauthorized();
  return viewer;
}

export async function requireApiProfile(opts: { allowSuspended?: boolean } = {}): Promise<ActiveViewer> {
  const viewer = await requireApiViewer();
  if (!viewer.profile) throw new ApiError(409, "onboarding_required", "Finish setting up your profile first.");
  if (viewer.profile.status === "suspended" && !opts.allowSuspended) {
    throw forbidden("Your account is suspended. You can still read your inbox and submit an appeal.");
  }
  return viewer as ActiveViewer;
}

export async function requireApiRole(roles: AdminRole[] = ["admin", "moderator"]): Promise<Viewer & { role: AdminRole }> {
  const viewer = await requireApiViewer();
  if (!viewer.role || !roles.includes(viewer.role)) throw forbidden();
  return viewer as Viewer & { role: AdminRole };
}

// ─── Page guards (redirect) ──────────────────────────────────────────────────
export async function requirePageViewer(next?: string): Promise<Viewer> {
  const viewer = await getViewer();
  if (!viewer) redirect(next ? `/login?next=${encodeURIComponent(next)}` : "/login");
  return viewer;
}

export async function requirePageProfile(next?: string): Promise<ActiveViewer> {
  const viewer = await requirePageViewer(next);
  if (!viewer.profile || !viewer.profile.onboardedAt) redirect("/onboarding");
  return viewer as ActiveViewer;
}

export async function requirePageRole(roles: AdminRole[] = ["admin", "moderator"]): Promise<Viewer & { role: AdminRole }> {
  const viewer = await requirePageViewer("/admin");
  if (!viewer.role || !roles.includes(viewer.role)) redirect("/home");
  return viewer as Viewer & { role: AdminRole };
}

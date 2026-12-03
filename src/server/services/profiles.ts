import "server-only";
import { and, eq, gt, ne, sql } from "drizzle-orm";
import { LIMITS } from "@/lib/constants";
import { normalizeUsername, usernameProblem } from "@/lib/validation";
import { getDb } from "@/server/db";
import { anonymousLinks, notificationPreferences, profiles, profileVisits, referralEvents } from "@/server/db/schema";
import { ApiError } from "@/server/errors";
import { dailyVisitorHash, hashIp, randomCode } from "@/server/crypto";
import { screenText } from "@/lib/moderation/heuristics";
import { hit, scaled } from "./rate-limit";

export type ProfileRow = typeof profiles.$inferSelect;

export interface PublicProfile {
  userId: string;
  username: string;
  displayName: string;
  bio: string;
  prompt: string;
  avatarUrl: string | null;
  acceptingMessages: boolean;
  showPublicAnswers: boolean;
}

export function avatarUrlFor(p: Pick<ProfileRow, "userId" | "avatarUpdatedAt" | "avatarMime">): string | null {
  if (!p.avatarMime || !p.avatarUpdatedAt) return null;
  return `/api/avatar/${p.userId}?v=${p.avatarUpdatedAt.getTime()}`;
}

export function toPublicProfile(p: ProfileRow): PublicProfile {
  return {
    userId: p.userId,
    username: p.username,
    displayName: p.displayName,
    bio: p.bio,
    prompt: p.prompt,
    avatarUrl: avatarUrlFor(p),
    acceptingMessages: p.acceptingMessages,
    showPublicAnswers: p.showPublicAnswers,
  };
}

function isUniqueViolation(error: unknown): boolean {
  const e = error as { code?: string; cause?: { code?: string } };
  return e?.code === "23505" || e?.cause?.code === "23505";
}

export async function isUsernameAvailable(raw: string, exceptUserId?: string): Promise<boolean> {
  const username = normalizeUsername(raw);
  if (usernameProblem(username)) return false;
  const existing = await getDb().query.profiles.findFirst({
    where: exceptUserId
      ? and(eq(profiles.username, username), ne(profiles.userId, exceptUserId))
      : eq(profiles.username, username),
    columns: { userId: true },
  });
  return !existing;
}

/** Profiles that can be shown publicly (active accounts only). */
export async function findActiveProfileByUsername(raw: string): Promise<ProfileRow | null> {
  const username = normalizeUsername(raw);
  if (usernameProblem(username)) return null;
  const row = await getDb().query.profiles.findFirst({ where: eq(profiles.username, username) });
  if (!row || row.status !== "active" || !row.onboardedAt) return null;
  return row;
}

async function uniqueLinkCode(): Promise<string> {
  for (let i = 0; i < 5; i++) {
    const code = randomCode(7);
    const clash = await getDb().query.anonymousLinks.findFirst({ where: eq(anonymousLinks.code, code), columns: { id: true } });
    if (!clash) return code;
  }
  throw new Error("Could not allocate a link code");
}

export interface OnboardingInput {
  username: string;
  displayName: string;
  bio: string;
  referredByUsername?: string;
}

export async function completeOnboarding(userId: string, input: OnboardingInput): Promise<ProfileRow> {
  assertPublicTextAllowed(input.displayName, input.bio);
  const db = getDb();
  const existing = await db.query.profiles.findFirst({ where: eq(profiles.userId, userId) });
  if (existing?.onboardedAt) throw new ApiError(409, "already_onboarded", "Your profile is already set up.");

  const referrer = input.referredByUsername ? await findActiveProfileByUsername(input.referredByUsername) : null;
  const code = await uniqueLinkCode();
  try {
    return await db.transaction(async (tx) => {
      const [profile] = await tx
        .insert(profiles)
        .values({
          userId,
          username: normalizeUsername(input.username),
          displayName: input.displayName,
          bio: input.bio,
          referredBy: referrer && referrer.userId !== userId ? referrer.userId : null,
          onboardedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: profiles.userId,
          set: { username: normalizeUsername(input.username), displayName: input.displayName, bio: input.bio, onboardedAt: new Date(), updatedAt: new Date() },
        })
        .returning();
      await tx.insert(anonymousLinks).values({ userId, code }).onConflictDoNothing();
      await tx.insert(notificationPreferences).values({ userId }).onConflictDoNothing();
      if (referrer && referrer.userId !== userId) {
        await tx.insert(referralEvents).values({ referrerId: referrer.userId, event: "signup", source: "profile" });
      }
      if (!profile) throw new Error("Profile insert returned nothing");
      return profile;
    });
  } catch (error) {
    if (isUniqueViolation(error)) throw new ApiError(409, "username_taken", "That username was just taken. Try another.");
    throw error;
  }
}

export interface ProfilePatch {
  displayName?: string;
  bio?: string;
  prompt?: string;
  username?: string;
  acceptingMessages?: boolean;
  showPublicAnswers?: boolean;
}

/** Public profile text appears in link previews, so it must pass the same screening as messages. */
export function assertPublicTextAllowed(...texts: Array<string | undefined>): void {
  for (const t of texts) {
    if (!t) continue;
    const { severity } = screenText(t);
    if (severity === "medium" || severity === "high") {
      throw new ApiError(422, "content_not_allowed", "That goes against our community guidelines. Try something kinder.");
    }
  }
}

export async function updateProfile(userId: string, patch: ProfilePatch): Promise<ProfileRow> {
  assertPublicTextAllowed(patch.displayName, patch.bio, patch.prompt);
  if (patch.username && !(await isUsernameAvailable(patch.username, userId))) {
    throw new ApiError(409, "username_taken", "That username is taken.");
  }
  try {
    const [row] = await getDb()
      .update(profiles)
      .set({ ...patch, ...(patch.username ? { username: normalizeUsername(patch.username) } : {}), updatedAt: new Date() })
      .where(eq(profiles.userId, userId))
      .returning();
    if (!row) throw new ApiError(404, "not_found", "Profile not found.");
    return row;
  } catch (error) {
    if (isUniqueViolation(error)) throw new ApiError(409, "username_taken", "That username is taken.");
    throw error;
  }
}

// Avatars
export function sniffImageMime(bytes: Uint8Array): "image/png" | "image/jpeg" | "image/webp" | null {
  if (bytes.length >= 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return "image/png";
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if (
    bytes.length >= 12 &&
    String.fromCharCode(bytes[0]!, bytes[1]!, bytes[2]!, bytes[3]!) === "RIFF" &&
    String.fromCharCode(bytes[8]!, bytes[9]!, bytes[10]!, bytes[11]!) === "WEBP"
  ) return "image/webp";
  return null;
}

/** Validates, then re-encodes (strips EXIF/GPS and any embedded payloads). */
export async function setAvatar(userId: string, bytes: Uint8Array): Promise<string> {
  if (bytes.byteLength === 0 || bytes.byteLength > LIMITS.avatarMaxBytes) {
    throw new ApiError(413, "file_too_large", "Please choose an image under 300 KB.");
  }
  if (!sniffImageMime(bytes)) throw new ApiError(415, "unsupported_type", "Use a PNG, JPEG or WebP image.");
  let output: Buffer;
  try {
    // Loaded on demand: sharp's native image library is heavy, and almost every page imports
    // this module, so a top-level import slowed every cold start for a feature few requests use.
    const { default: sharp } = await import("sharp");
    output = await sharp(bytes, { limitInputPixels: 4096 * 4096 })
      .rotate()
      .resize(256, 256, { fit: "cover" })
      .webp({ quality: 82 })
      .toBuffer();
  } catch {
    throw new ApiError(415, "unsupported_type", "That image couldn't be read. Try another one.");
  }
  const now = new Date();
  await getDb()
    .update(profiles)
    .set({ avatar: output, avatarMime: "image/webp", avatarUpdatedAt: now, updatedAt: now })
    .where(eq(profiles.userId, userId));
  return `/api/avatar/${userId}?v=${now.getTime()}`;
}

export async function removeAvatar(userId: string): Promise<void> {
  await getDb()
    .update(profiles)
    .set({ avatar: null, avatarMime: null, avatarUpdatedAt: null, updatedAt: new Date() })
    .where(eq(profiles.userId, userId));
}

export async function getAvatar(userId: string): Promise<{ bytes: Buffer; mime: string } | null> {
  const row = await getDb().query.profiles.findFirst({
    where: eq(profiles.userId, userId),
    columns: { avatar: true, avatarMime: true, status: true },
  });
  if (!row?.avatar || !row.avatarMime || row.status !== "active") return null;
  return { bytes: row.avatar, mime: row.avatarMime };
}

// Anonymous links
export async function getActiveLink(userId: string): Promise<{ code: string } | null> {
  const row = await getDb().query.anonymousLinks.findFirst({
    where: and(eq(anonymousLinks.userId, userId), eq(anonymousLinks.active, true)),
    columns: { code: true },
  });
  return row ?? null;
}

/** Revokes the current short link and issues a new one (e.g. if it leaked somewhere unwanted). */
export async function regenerateLink(userId: string): Promise<{ code: string }> {
  const code = await uniqueLinkCode();
  await getDb().transaction(async (tx) => {
    await tx
      .update(anonymousLinks)
      .set({ active: false, revokedAt: new Date() })
      .where(and(eq(anonymousLinks.userId, userId), eq(anonymousLinks.active, true)));
    await tx.insert(anonymousLinks).values({ userId, code });
  });
  return { code };
}

export async function resolveLinkCode(code: string): Promise<string | null> {
  if (!/^[a-z0-9]{4,12}$/.test(code)) return null;
  const db = getDb();
  const link = await db.query.anonymousLinks.findFirst({
    where: and(eq(anonymousLinks.code, code), eq(anonymousLinks.active, true)),
    columns: { userId: true },
  });
  if (!link) return null;
  const profile = await db.query.profiles.findFirst({
    where: and(eq(profiles.userId, link.userId), eq(profiles.status, "active")),
    columns: { username: true },
  });
  return profile?.username ?? null;
}

// Visits & referrals
const SOURCE_PATTERN = /^[a-z0-9_-]{1,32}$/;

export function sanitizeSource(source: string | null | undefined): string | null {
  if (!source) return null;
  const s = source.toLowerCase();
  return SOURCE_PATTERN.test(s) ? s : null;
}

export async function recordProfileVisit(args: {
  profileUserId: string;
  page: "profile" | "send" | "answer";
  ip: string;
  userAgent: string;
  source: string | null;
}): Promise<void> {
  const db = getDb();
  const visitorHash = dailyVisitorHash(args.ip, args.userAgent);
  // Bounded writes: per-network rate limit, then one row per visitor/page/day.
  const budget = await hit(scaled({ name: "visit:ip", limit: 30, windowSeconds: 60 }), hashIp(args.ip));
  if (!budget.allowed) return;
  const seen = await db.query.profileVisits.findFirst({
    where: and(
      eq(profileVisits.profileUserId, args.profileUserId),
      eq(profileVisits.page, args.page),
      eq(profileVisits.visitorHash, visitorHash),
      gt(profileVisits.createdAt, new Date(Date.now() - 24 * 60 * 60 * 1000)),
    ),
    columns: { id: true },
  });
  if (seen) return;
  await db.insert(profileVisits).values({
    profileUserId: args.profileUserId,
    page: args.page,
    visitorHash,
    source: sanitizeSource(args.source),
  });
  if (args.page === "send") {
    await db.insert(referralEvents).values({ referrerId: args.profileUserId, event: "link_visit", source: sanitizeSource(args.source) });
  }
}

export async function profileStats(userId: string): Promise<{ visits7d: number; messagesTotal: number; answersPublic: number }> {
  const result = await getDb().execute<{ visits7d: string; messages_total: string; answers_public: string }>(sql`
    SELECT
      (SELECT count(*) FROM profile_visits WHERE profile_user_id = ${userId} AND created_at > now() - interval '7 days') AS "visits7d",
      (SELECT count(*) FROM messages WHERE recipient_id = ${userId} AND deleted_at IS NULL AND status = 'visible') AS messages_total,
      (SELECT count(*) FROM answers WHERE user_id = ${userId} AND visibility = 'public' AND status = 'visible') AS answers_public`);
  const r = result.rows[0];
  return {
    visits7d: Number(r?.visits7d ?? 0),
    messagesTotal: Number(r?.messages_total ?? 0),
    answersPublic: Number(r?.answers_public ?? 0),
  };
}

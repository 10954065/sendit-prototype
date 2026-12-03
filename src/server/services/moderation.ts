import "server-only";
import { and, desc, eq, ilike, or, sql } from "drizzle-orm";
import { getDb } from "@/server/db";
import {
  adminRoles, answers, appeals, messageConsentRecords, messagePrivateSenders, messages, moderationActions,
  profiles, prompts, reports, session, user,
} from "@/server/db/schema";
import { ApiError, forbidden, notFound } from "@/server/errors";
import type { AdminRole } from "@/server/auth/viewer";
import { audit } from "./audit";
import { notify } from "./notifications";

type ReportTarget = "message" | "answer" | "profile" | "prompt";
const isUuid = (s: string) => /^[0-9a-f-]{36}$/i.test(s);

/** Resolves the reported content and checks the reporter is allowed to see it. */
async function resolveTarget(targetType: ReportTarget, targetId: string, reporterId: string | null) {
  const db = getDb();
  if (targetType === "message") {
    const m = isUuid(targetId) ? await db.query.messages.findFirst({ where: eq(messages.id, targetId) }) : undefined;
    // Your own inbox message: the anonymous sender is the subject, not you.
    if (m && reporterId && m.recipientId === reporterId) return { ownerId: null as string | null, snapshot: m.body };
    // A reply its recipient shared publicly (/r/[code]): anyone who can see it may report it,
    // and the person who chose to publish it is accountable for it.
    if (m?.shareCode && !m.deletedAt) {
      const context = m.promptText ? `Shared reply to: ${m.promptText}\n` : "Shared reply\n";
      return { ownerId: m.recipientId as string | null, snapshot: `${context}${m.body}` };
    }
    if (!reporterId) throw forbidden("Sign in to report a message.");
    throw notFound("Message");
  }
  if (targetType === "answer") {
    const a = isUuid(targetId) ? await db.query.answers.findFirst({ where: eq(answers.id, targetId) }) : undefined;
    if (!a || (a.visibility !== "public" && a.userId !== reporterId)) throw notFound("Answer");
    return { ownerId: a.userId, snapshot: `Q: ${a.questionSnapshot}\nA: ${a.body}` };
  }
  if (targetType === "prompt") {
    const post = isUuid(targetId) ? await db.query.prompts.findFirst({ where: eq(prompts.id, targetId) }) : undefined;
    if (!post) throw notFound("Post");
    const photoNote = post.photoUpdatedAt ? "\n[Post has a photo, shown below]" : "";
    return { ownerId: post.userId, snapshot: `Post: ${post.text}${photoNote}` };
  }
  const p = await db.query.profiles.findFirst({ where: eq(profiles.userId, targetId) });
  if (!p) throw notFound("Profile");
  return { ownerId: p.userId, snapshot: `@${p.username} · ${p.displayName}\n${p.bio}\n${p.prompt}` };
}

export async function createReport(input: {
  reporterId: string | null;
  targetType: ReportTarget;
  targetId: string;
  reason: string;
  details: string;
}): Promise<{ id: string; snapshot: string }> {
  const target = await resolveTarget(input.targetType, input.targetId, input.reporterId);
  if (target.ownerId && target.ownerId === input.reporterId) throw new ApiError(422, "own_content", "You can't report your own content.");
  const [row] = await getDb()
    .insert(reports)
    .values({
      reporterId: input.reporterId,
      targetType: input.targetType,
      targetId: input.targetId,
      targetUserId: target.ownerId,
      reason: input.reason as (typeof reports.$inferInsert)["reason"],
      details: input.details,
      contentSnapshot: target.snapshot.slice(0, 2000),
    })
    .returning({ id: reports.id });
  if (!row) throw new Error("Report insert failed");
  return { id: row.id, snapshot: target.snapshot };
}

export async function attachAiAssessment(reportId: string, assessment: { flagged: boolean; categories: string[]; severity: string; model: string }) {
  await getDb().update(reports).set({ aiAssessment: assessment }).where(eq(reports.id, reportId));
}

function reasonFor(categories: string[]): (typeof reports.$inferInsert)["reason"] {
  if (categories.includes("threat")) return "threat";
  if (categories.includes("self_harm")) return "self_harm";
  if (categories.includes("sexual") || categories.includes("sexual_minors")) return "sexual";
  if (categories.includes("hate")) return "hate";
  return "harassment";
}

/** System-generated report for content automated checks consider high-severity. Never penalises accounts. */
export async function autoFlagMessage(messageId: string, body: string, categories: string[], model: string) {
  const db = getDb();
  const [report] = await db
    .insert(reports)
    .values({
      reporterId: null,
      targetType: "message",
      targetId: messageId,
      targetUserId: null,
      reason: reasonFor(categories),
      details: "Automatically flagged for human review",
      contentSnapshot: body,
      aiAssessment: { flagged: true, categories, severity: "high", model },
    })
    .returning({ id: reports.id });
  await db.insert(moderationActions).values({
    moderatorId: null,
    action: "auto_flag",
    targetType: "message",
    targetId: messageId,
    reportId: report?.id,
    reason: `Held for human review (${categories.join(", ") || "high severity"})`,
  });
}

// Moderator queue
export async function listReports(status: "open" | "actioned" | "dismissed" = "open", limit = 50) {
  return getDb().select().from(reports).where(eq(reports.status, status)).orderBy(desc(reports.createdAt)).limit(limit);
}

export async function getReport(id: string) {
  if (!isUuid(id)) throw notFound("Report");
  const r = await getDb().query.reports.findFirst({ where: eq(reports.id, id) });
  if (!r) throw notFound("Report");
  return r;
}

export type ContentDecision = "dismiss" | "hide" | "remove" | "restore";
export type UserDecision = "none" | "warn" | "suspend" | "ban";

export async function resolveReport(
  moderator: { id: string; role: AdminRole },
  reportId: string,
  decision: { content: ContentDecision; user: UserDecision; note: string },
) {
  if (decision.user === "ban" && moderator.role !== "admin") throw forbidden("Only admins can ban accounts.");
  const report = await getReport(reportId);
  if (report.status !== "open") throw new ApiError(409, "already_resolved", "This report was already resolved.");
  const db = getDb();
  await db.transaction(async (tx) => {
    // Atomic claim: a concurrent moderator resolving the same report gets a 409.
    const claimed = await tx
      .update(reports)
      .set({ status: decision.content === "dismiss" && decision.user === "none" ? "dismissed" : "actioned", resolvedBy: moderator.id, resolvedAt: new Date(), resolutionNote: decision.note })
      .where(and(eq(reports.id, reportId), eq(reports.status, "open")))
      .returning({ id: reports.id });
    if (claimed.length === 0) throw new ApiError(409, "already_resolved", "This report was already resolved.");
    if (decision.content !== "dismiss") {
      const status = decision.content === "restore" ? "visible" : decision.content === "hide" ? "held" : "removed";
      if (report.targetType === "message") {
        await tx.update(messages).set({ status }).where(eq(messages.id, report.targetId));
        // Public answers quote the message text, so they follow its fate.
        await tx.update(answers).set({ status: status === "visible" ? "visible" : "removed" }).where(eq(answers.messageId, report.targetId));
      } else if (report.targetType === "prompt") {
        await tx.update(prompts).set({ active: status === "visible" }).where(eq(prompts.id, report.targetId));
      } else if (report.targetType === "answer") {
        await tx.update(answers).set({ status: status === "visible" ? "visible" : "removed" }).where(eq(answers.id, report.targetId));
      }
    }
    await tx.insert(moderationActions).values({
      moderatorId: moderator.id,
      action: decision.content === "dismiss" ? "dismiss_report" : decision.content === "restore" ? "restore_content" : decision.content === "hide" ? "hide_content" : "remove_content",
      targetType: report.targetType,
      targetId: report.targetId,
      targetUserId: report.targetUserId,
      reportId,
      reason: decision.note,
    });
    await audit({ actorId: moderator.id, action: "report.resolve", targetType: "report", targetId: reportId, metadata: { content: decision.content, user: decision.user } }, tx);
  });
  if (report.targetUserId && (decision.content === "remove" || decision.content === "hide")) {
    await notify({ userId: report.targetUserId, type: "moderation", title: "Some of your content was removed", body: "It didn't meet our community guidelines. You can appeal from Settings → Account.", href: "/settings/account#appeals" });
  }
  if (report.targetUserId && decision.user !== "none") {
    await setUserStatus(moderator, report.targetUserId, decision.user, decision.note, reportId);
  }
}

export async function setUserStatus(
  actor: { id: string; role: AdminRole },
  userId: string,
  decision: "warn" | "suspend" | "ban" | "reinstate",
  reason: string,
  reportId?: string,
) {
  if (decision === "ban" && actor.role !== "admin") throw forbidden("Only admins can ban accounts.");
  if (userId === actor.id) throw new ApiError(422, "self_action", "You can't moderate your own account.");
  const db = getDb();
  const target = await db.query.profiles.findFirst({ where: eq(profiles.userId, userId) });
  if (!target) throw notFound("User");
  const targetRole = await db.query.adminRoles.findFirst({ where: eq(adminRoles.userId, userId) });
  if (targetRole && actor.role !== "admin") throw forbidden("Moderators can't act on staff accounts.");

  if (target.status === "banned" && actor.role !== "admin") throw forbidden("Only admins can change a banned account.");
  const status = decision === "suspend" ? "suspended" : decision === "ban" ? "banned" : decision === "reinstate" ? "active" : target.status;
  await db.transaction(async (tx) => {
    await tx.update(profiles).set({ status, statusReason: decision === "reinstate" ? null : reason, updatedAt: new Date() }).where(eq(profiles.userId, userId));
    const [action] = await tx
      .insert(moderationActions)
      .values({
        moderatorId: actor.id,
        action: decision === "warn" ? "warn_user" : decision === "suspend" ? "suspend_user" : decision === "ban" ? "ban_user" : "reinstate_user",
        targetType: "user",
        targetId: userId,
        targetUserId: userId,
        reportId,
        reason,
      })
      .returning({ id: moderationActions.id });
    if (decision === "ban") await tx.delete(session).where(eq(session.userId, userId));
    await audit({ actorId: actor.id, action: `user.${decision}`, targetType: "user", targetId: userId, justification: reason, metadata: { moderationActionId: action?.id } }, tx);
  });
  const copy = {
    warn: ["A note from the Lowkie team", "Please review our community guidelines. Repeated issues can lead to suspension."],
    suspend: ["Your account is suspended", "You can still read your inbox. You can appeal from Settings → Account."],
    ban: ["Your account has been banned", "You can appeal by contacting support."],
    reinstate: ["Your account is active again", "Thanks for your patience. Welcome back!"],
  } as const;
  const [title, body] = copy[decision];
  await notify({ userId, type: "moderation", title, body, href: "/settings/account#appeals" });
}

// Appeals
export async function createAppeal(userId: string, input: { moderationActionId?: string; message: string }) {
  const db = getDb();
  if (input.moderationActionId) {
    const action = await db.query.moderationActions.findFirst({ where: and(eq(moderationActions.id, input.moderationActionId), eq(moderationActions.targetUserId, userId)) });
    if (!action) throw notFound("Moderation decision");
  }
  const open = await db.query.appeals.findFirst({ where: and(eq(appeals.userId, userId), eq(appeals.status, "open")) });
  if (open) throw new ApiError(409, "appeal_open", "You already have an open appeal. We'll get back to you soon.");
  const [row] = await db.insert(appeals).values({ userId, moderationActionId: input.moderationActionId, message: input.message }).returning();
  return row;
}

export async function listUserModerationHistory(userId: string) {
  const db = getDb();
  const [actions, userAppeals] = await Promise.all([
    db.select({ id: moderationActions.id, action: moderationActions.action, reason: moderationActions.reason, createdAt: moderationActions.createdAt })
      .from(moderationActions)
      .where(and(eq(moderationActions.targetUserId, userId), sql`${moderationActions.action} <> 'auto_flag'`))
      .orderBy(desc(moderationActions.createdAt))
      .limit(20),
    db.select().from(appeals).where(eq(appeals.userId, userId)).orderBy(desc(appeals.createdAt)).limit(10),
  ]);
  return { actions, appeals: userAppeals };
}

export async function listAppeals(status: "open" | "upheld" | "overturned" = "open") {
  return getDb()
    .select({ appeal: appeals, username: profiles.username, profileStatus: profiles.status })
    .from(appeals)
    .innerJoin(profiles, eq(profiles.userId, appeals.userId))
    .where(eq(appeals.status, status))
    .orderBy(desc(appeals.createdAt))
    .limit(50);
}

export async function resolveAppeal(actor: { id: string; role: AdminRole }, appealId: string, decision: "upheld" | "overturned", note: string) {
  const db = getDb();
  if (!isUuid(appealId)) throw notFound("Appeal");
  const appeal = await db.query.appeals.findFirst({ where: eq(appeals.id, appealId) });
  if (!appeal) throw notFound("Appeal");
  if (appeal.status !== "open") throw new ApiError(409, "already_resolved", "Already resolved.");
  await db.update(appeals).set({ status: decision, reviewerId: actor.id, decisionNote: note, resolvedAt: new Date() }).where(eq(appeals.id, appealId));
  await audit({ actorId: actor.id, action: `appeal.${decision}`, targetType: "appeal", targetId: appealId, justification: note });
  if (decision === "overturned") {
    await setUserStatus(actor, appeal.userId, "reinstate", `Appeal overturned: ${note}`);
  } else {
    await notify({ userId: appeal.userId, type: "appeal_update", title: "Your appeal was reviewed", body: "After review, the original decision stands.", href: "/settings/account#appeals" });
  }
}

// Users (admin)
export async function searchUsers(q: string, limit = 30) {
  const term = `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
  return getDb()
    .select({
      userId: profiles.userId, username: profiles.username, displayName: profiles.displayName, status: profiles.status,
      statusReason: profiles.statusReason, createdAt: profiles.createdAt, email: user.email, emailVerified: user.emailVerified,
    })
    .from(profiles)
    .innerJoin(user, eq(user.id, profiles.userId))
    .where(q ? or(ilike(profiles.username, term), ilike(profiles.displayName, term), ilike(user.email, term)) : undefined)
    .orderBy(desc(profiles.createdAt))
    .limit(limit);
}

/**
 * Break-glass lookup of who sent a message, for safety/legal investigations.
 * Admin-only, requires a written justification, always audited. Returns only
 * the sender's account identity and consent status, never IP or device data.
 */
export async function lookupMessageSender(actor: { id: string; role: AdminRole }, messageId: string, justification: string) {
  if (actor.role !== "admin") throw forbidden("Only admins can access sender identity.");
  if (justification.trim().length < 20) throw new ApiError(422, "justification_required", "Explain why access is necessary (at least 20 characters).");
  if (!isUuid(messageId)) throw notFound("Message");
  const db = getDb();
  const sender = await db.query.messagePrivateSenders.findFirst({ where: eq(messagePrivateSenders.messageId, messageId) });
  if (!sender) throw notFound("Message");
  const consent = await db.query.messageConsentRecords.findFirst({ where: eq(messageConsentRecords.messageId, messageId) });
  const profile = sender.senderUserId ? await db.query.profiles.findFirst({ where: eq(profiles.userId, sender.senderUserId), columns: { userId: true, username: true, status: true } }) : null;
  await audit({ actorId: actor.id, action: "sender_identity.lookup", targetType: "message", targetId: messageId, justification: justification.trim() });
  return {
    senderType: sender.senderType,
    account: profile ? { userId: profile.userId, username: profile.username, status: profile.status } : null,
    consent: consent ? { choice: consent.choice, version: consent.consentVersion, at: consent.consentedAt.toISOString() } : null,
  };
}

/** Badge count for the admin sidebar. */
export async function countOpenReports(): Promise<number> {
  const [row] = await getDb().select({ n: sql<number>`count(*)::int` }).from(reports).where(eq(reports.status, "open"));
  return Number(row?.n ?? 0);
}

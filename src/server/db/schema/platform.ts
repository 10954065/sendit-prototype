import {
  boolean,
  index,
  integer,
  jsonb,
  numeric,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";
import { user } from "./auth";

// ─── Notifications ──────────────────────────────────────────────────────────
export const notificationType = pgEnum("notification_type", [
  "new_message",
  "answer_reaction",
  "moderation",
  "security",
  "account",
  "appeal_update",
]);

export const notifications = pgTable(
  "notifications",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    type: notificationType("type").notNull(),
    title: varchar("title", { length: 120 }).notNull(),
    body: varchar("body", { length: 280 }).notNull().default(""),
    href: varchar("href", { length: 200 }),
    readAt: timestamp("read_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("notifications_user_idx").on(t.userId, t.createdAt.desc())],
);

export const notificationPreferences = pgTable("notification_preferences", {
  userId: text("user_id")
    .primaryKey()
    .references(() => user.id, { onDelete: "cascade" }),
  newMessage: boolean("new_message").notNull().default(true),
  answerReactions: boolean("answer_reactions").notNull().default(true),
  productUpdates: boolean("product_updates").notNull().default(false),
  /** Reserved for the Web Push provider; stored but only used once push ships. */
  pushEnabled: boolean("push_enabled").notNull().default(false),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

// ─── Moderation ─────────────────────────────────────────────────────────────
export const reportTarget = pgEnum("report_target", ["message", "answer", "profile"]);
export const reportReason = pgEnum("report_reason", [
  "harassment",
  "threat",
  "bullying",
  "sexual",
  "hate",
  "self_harm",
  "spam",
  "impersonation",
  "other",
]);
export const reportStatus = pgEnum("report_status", ["open", "actioned", "dismissed"]);

export const reports = pgTable(
  "reports",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    reporterId: text("reporter_id").references(() => user.id, { onDelete: "set null" }),
    targetType: reportTarget("target_type").notNull(),
    targetId: varchar("target_id", { length: 64 }).notNull(),
    /** Owner of the reported content, for queue context and actions. */
    targetUserId: text("target_user_id").references(() => user.id, { onDelete: "set null" }),
    reason: reportReason("reason").notNull(),
    details: varchar("details", { length: 500 }).notNull().default(""),
    /** Snapshot of the reported text so evidence survives deletion. */
    contentSnapshot: varchar("content_snapshot", { length: 2000 }),
    aiAssessment: jsonb("ai_assessment").$type<{
      flagged: boolean;
      categories: string[];
      severity: string;
      model: string;
    }>(),
    status: reportStatus("status").notNull().default("open"),
    resolvedBy: text("resolved_by").references(() => user.id, { onDelete: "set null" }),
    resolutionNote: varchar("resolution_note", { length: 500 }),
    resolvedAt: timestamp("resolved_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("reports_status_idx").on(t.status, t.createdAt.desc()),
    index("reports_target_idx").on(t.targetType, t.targetId),
  ],
);

export const moderationActionKind = pgEnum("moderation_action_kind", [
  "hide_content",
  "remove_content",
  "restore_content",
  "dismiss_report",
  "warn_user",
  "suspend_user",
  "ban_user",
  "reinstate_user",
  "auto_flag",
]);

export const moderationActions = pgTable(
  "moderation_actions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** Null for automated (AI/heuristic) flags. Automated actions never suspend or ban. */
    moderatorId: text("moderator_id").references(() => user.id, { onDelete: "set null" }),
    action: moderationActionKind("action").notNull(),
    targetType: varchar("target_type", { length: 16 }).notNull(),
    targetId: varchar("target_id", { length: 64 }).notNull(),
    targetUserId: text("target_user_id").references(() => user.id, { onDelete: "set null" }),
    reportId: uuid("report_id").references(() => reports.id, { onDelete: "set null" }),
    reason: varchar("reason", { length: 500 }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("moderation_actions_target_user_idx").on(t.targetUserId),
    index("moderation_actions_created_idx").on(t.createdAt.desc()),
  ],
);

export const appealStatus = pgEnum("appeal_status", ["open", "upheld", "overturned"]);

export const appeals = pgTable(
  "appeals",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    moderationActionId: uuid("moderation_action_id").references(() => moderationActions.id, {
      onDelete: "set null",
    }),
    message: varchar("message", { length: 1000 }).notNull(),
    status: appealStatus("status").notNull().default("open"),
    reviewerId: text("reviewer_id").references(() => user.id, { onDelete: "set null" }),
    decisionNote: varchar("decision_note", { length: 500 }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    resolvedAt: timestamp("resolved_at", { withTimezone: true }),
  },
  (t) => [index("appeals_status_idx").on(t.status, t.createdAt.desc())],
);

// ─── Administration ─────────────────────────────────────────────────────────
export const adminRole = pgEnum("admin_role", ["admin", "moderator"]);

export const adminRoles = pgTable("admin_roles", {
  userId: text("user_id")
    .primaryKey()
    .references(() => user.id, { onDelete: "cascade" }),
  role: adminRole("role").notNull(),
  grantedBy: text("granted_by").references(() => user.id, { onDelete: "set null" }),
  grantedAt: timestamp("granted_at", { withTimezone: true }).notNull().defaultNow(),
});

export const auditLogs = pgTable(
  "audit_logs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    actorId: text("actor_id").references(() => user.id, { onDelete: "set null" }),
    action: varchar("action", { length: 64 }).notNull(),
    targetType: varchar("target_type", { length: 32 }),
    targetId: varchar("target_id", { length: 64 }),
    justification: varchar("justification", { length: 500 }),
    metadata: jsonb("metadata").$type<Record<string, unknown>>(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("audit_logs_created_idx").on(t.createdAt.desc()),
    index("audit_logs_actor_idx").on(t.actorId),
  ],
);

export const platformSettings = pgTable("platform_settings", {
  key: varchar("key", { length: 64 }).primaryKey(),
  value: jsonb("value").notNull(),
  updatedBy: text("updated_by").references(() => user.id, { onDelete: "set null" }),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

// ─── Analytics & infrastructure ─────────────────────────────────────────────
export const aiUsageLogs = pgTable(
  "ai_usage_logs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id").references(() => user.id, { onDelete: "set null" }),
    feature: varchar("feature", { length: 32 }).notNull(),
    model: varchar("model", { length: 80 }).notNull(),
    status: varchar("status", { length: 16 }).notNull(),
    promptTokens: integer("prompt_tokens").notNull().default(0),
    completionTokens: integer("completion_tokens").notNull().default(0),
    latencyMs: integer("latency_ms").notNull().default(0),
    estimatedCostUsd: numeric("estimated_cost_usd", { precision: 12, scale: 8 })
      .notNull()
      .default("0"),
    errorCode: varchar("error_code", { length: 64 }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("ai_usage_created_idx").on(t.createdAt.desc()),
    index("ai_usage_user_idx").on(t.userId, t.createdAt.desc()),
  ],
);

export const referralEvent = pgEnum("referral_event", ["link_visit", "signup", "message_sent"]);

export const referralEvents = pgTable(
  "referral_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** The user whose link/card drove the event. */
    referrerId: text("referrer_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    event: referralEvent("event").notNull(),
    source: varchar("source", { length: 32 }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("referral_events_referrer_idx").on(t.referrerId, t.createdAt.desc())],
);

export const profileVisits = pgTable(
  "profile_visits",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    profileUserId: text("profile_user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    page: varchar("page", { length: 16 }).notNull(),
    /** Daily-rotating HMAC; lets us count unique visitors without storing identifiers. */
    visitorHash: varchar("visitor_hash", { length: 64 }),
    source: varchar("source", { length: 32 }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("profile_visits_user_idx").on(t.profileUserId, t.createdAt.desc()),
    index("profile_visits_created_idx").on(t.createdAt),
  ],
);

/** Fixed-window rate-limit counters (Postgres-backed so limits hold across serverless instances). */
export const rateLimitBuckets = pgTable(
  "rate_limit_buckets",
  {
    key: varchar("key", { length: 160 }).notNull(),
    windowStart: timestamp("window_start", { withTimezone: true }).notNull(),
    count: integer("count").notNull().default(0),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.key, t.windowStart] }),
    index("rate_limit_expires_idx").on(t.expiresAt),
  ],
);

import {
  boolean,
  index,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";
import { user } from "./auth";
import { messages } from "./messaging";

export const answerVisibility = pgEnum("answer_visibility", ["private", "public"]);
export const answerStatus = pgEnum("answer_status", ["visible", "removed"]);
export const reactionKind = pgEnum("reaction_kind", ["love", "laugh", "fire", "wow"]);
export const shareChannel = pgEnum("share_channel", [
  "download",
  "native",
  "whatsapp",
  "copy_link",
  "instagram_export",
  "snapchat_export",
  "tiktok_export",
  "x",
  "facebook",
  "telegram",
  "sms",
]);
export const shareTarget = pgEnum("share_target", ["answer", "profile", "link", "prompt"]);

export const answers = pgTable(
  "answers",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    messageId: uuid("message_id")
      .notNull()
      .references(() => messages.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    /** Snapshot of the question at answer time, so later moderation of the inbox copy is explicit. */
    questionSnapshot: varchar("question_snapshot", { length: 1000 }).notNull(),
    body: varchar("body", { length: 1000 }).notNull(),
    visibility: answerVisibility("visibility").notNull().default("private"),
    status: answerStatus("status").notNull().default("visible"),
    theme: varchar("theme", { length: 24 }).notNull().default("gradient"),
    showCta: boolean("show_cta").notNull().default(true),
    aiAssisted: boolean("ai_assisted").notNull().default(false),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("answers_message_unique").on(t.messageId),
    index("answers_user_idx").on(t.userId, t.createdAt.desc()),
    index("answers_public_feed_idx").on(t.visibility, t.status, t.publishedAt.desc()),
  ],
);

export const answerReactions = pgTable(
  "answer_reactions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    answerId: uuid("answer_id")
      .notNull()
      .references(() => answers.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    kind: reactionKind("kind").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("answer_reactions_unique").on(t.answerId, t.userId)],
);

/** Share events. Contains no device or network identifiers. */
export const answerShares = pgTable(
  "answer_shares",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    answerId: uuid("answer_id").references(() => answers.id, { onDelete: "cascade" }),
    userId: text("user_id").references(() => user.id, { onDelete: "set null" }),
    target: shareTarget("target").notNull(),
    channel: shareChannel("channel").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("answer_shares_created_idx").on(t.createdAt),
    index("answer_shares_answer_idx").on(t.answerId),
  ],
);

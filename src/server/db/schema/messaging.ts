import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  integer,
  index,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";
import { user } from "./auth";
import { bytea } from "./profiles";

export const messageStatus = pgEnum("message_status", ["visible", "held", "removed"]);
export const messageCategory = pgEnum("message_category", [
  "question",
  "compliment",
  "confession",
  "crush",
  "feedback",
  "joke",
  "other",
]);
export const senderType = pgEnum("sender_type", ["guest", "registered"]);
export const consentChoice = pgEnum("consent_choice", ["anonymous_forever", "reveal_eligible"]);

/**
 * A post the user shares to collect anonymous replies, e.g. "confession time 🤫".
 * Each has its own short link (/p/[code]); replies are tagged with it in the inbox.
 */
export const prompts = pgTable(
  "prompts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    code: varchar("code", { length: 12 }).notNull(),
    text: varchar("text", { length: 120 }).notNull(),
    theme: varchar("theme", { length: 24 }).notNull().default("gradient"),
    active: boolean("active").notNull().default(true),
    /** Set when the post has a photo; also the cache-busting version for its URL. */
    photoUpdatedAt: timestamp("photo_updated_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("prompts_code_unique").on(t.code), index("prompts_user_idx").on(t.userId, t.createdAt.desc())],
);

/**
 * A post photo, re-encoded server-side (EXIF/GPS stripped). Kept out of `prompts`
 * so post lists never load image bytes.
 */
export const promptPhotos = pgTable("prompt_photos", {
  promptId: uuid("prompt_id")
    .primaryKey()
    .references(() => prompts.id, { onDelete: "cascade" }),
  bytes: bytea("bytes").notNull(),
  mime: varchar("mime", { length: 32 }).notNull(),
  width: integer("width").notNull(),
  height: integer("height").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/**
 * Inbox records. Deliberately contains NO sender information of any kind.
 * Everything about who sent a message lives in `message_private_senders`,
 * which is never joined into recipient-facing queries.
 */
export const messages = pgTable(
  "messages",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    recipientId: text("recipient_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    body: varchar("body", { length: 1000 }).notNull(),
    /** The post this message replies to (the recipient's own content, not sender data). */
    promptId: uuid("prompt_id").references(() => prompts.id, { onDelete: "set null" }),
    /** Snapshot so the context survives if the post is deleted. */
    promptText: varchar("prompt_text", { length: 120 }),
    status: messageStatus("status").notNull().default("visible"),
    category: messageCategory("category"),
    /** Set when automated moderation thinks the content may be harmful; UI blurs it. */
    sensitive: boolean("sensitive").notNull().default(false),
    moderationFlags: jsonb("moderation_flags").$type<string[]>(),
    readAt: timestamp("read_at", { withTimezone: true }),
    pinnedAt: timestamp("pinned_at", { withTimezone: true }),
    archivedAt: timestamp("archived_at", { withTimezone: true }),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
    /**
     * Set when the recipient shares this reply publicly (/r/[code]) so whoever taps the
     * story link can read it. Null = private. The recipient can turn it off any time.
     */
    shareCode: varchar("share_code", { length: 12 }).unique(),
    sharedAt: timestamp("shared_at", { withTimezone: true }),
    /**
     * True when the recipient shared the whole conversation (post → this reply → their answer),
     * so the public link shows their answer too. Answers stay off the public link otherwise.
     */
    shareWithAnswer: boolean("share_with_answer").notNull().default(false),
    /**
     * When the message disappears (48h after it arrives). Null = kept: replying to a
     * message keeps it, because deleting it would also delete the reply.
     */
    expiresAt: timestamp("expires_at", { withTimezone: true }).default(sql`now() + interval '48 hours'`),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("messages_expiry_idx").on(t.expiresAt).where(sql`${t.expiresAt} IS NOT NULL`),
    index("messages_inbox_idx").on(t.recipientId, t.createdAt.desc(), t.id.desc()),
    index("messages_unread_idx")
      .on(t.recipientId)
      .where(sql`${t.readAt} IS NULL AND ${t.deletedAt} IS NULL`),
    index("messages_status_idx").on(t.status),
    index("messages_prompt_idx").on(t.promptId),
  ],
);

/**
 * PRIVATE. Who sent a message. Never exposed to recipients.
 * `ipHash` is an HMAC of the IP (never the raw IP) used for rate limiting,
 * blocking guests and abuse investigation; it is nulled by the retention job.
 */
export const messagePrivateSenders = pgTable(
  "message_private_senders",
  {
    messageId: uuid("message_id")
      .primaryKey()
      .references(() => messages.id, { onDelete: "cascade" }),
    senderType: senderType("sender_type").notNull(),
    senderUserId: text("sender_user_id").references(() => user.id, { onDelete: "set null" }),
    ipHash: varchar("ip_hash", { length: 64 }),
    /** Client-generated idempotency key; prevents double submission. */
    clientNonce: varchar("client_nonce", { length: 64 }).notNull(),
    contentHash: varchar("content_hash", { length: 64 }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("private_senders_nonce_unique").on(t.clientNonce),
    index("private_senders_user_idx").on(t.senderUserId),
    index("private_senders_ip_idx").on(t.ipHash),
    check(
      "private_senders_type_matches_user",
      sql`(${t.senderType} = 'guest' AND ${t.senderUserId} IS NULL) OR (${t.senderType} = 'registered')`,
    ),
  ],
);

/**
 * PRIVATE. Append-only consent ledger for registered senders.
 * A database trigger (see drizzle/0001_privacy_triggers.sql) makes rows
 * immutable and refuses rows for guest messages or mismatched senders.
 * Guest messages never have a consent record and are always anonymous forever.
 */
export const messageConsentRecords = pgTable(
  "message_consent_records",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    messageId: uuid("message_id")
      .notNull()
      .references(() => messages.id, { onDelete: "cascade" }),
    senderUserId: text("sender_user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    choice: consentChoice("choice").notNull(),
    consentVersion: varchar("consent_version", { length: 16 }).notNull(),
    /** True only when the sender affirmatively ticked the consent box. */
    explicit: boolean("explicit").notNull(),
    consentedAt: timestamp("consented_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("consent_one_per_message").on(t.messageId),
    index("consent_sender_idx").on(t.senderUserId),
    check(
      "consent_reveal_requires_explicit",
      sql`${t.choice} = 'anonymous_forever' OR ${t.explicit} = true`,
    ),
  ],
);

/**
 * A recipient blocking a sender. The recipient never learns who they blocked:
 * the row is created from a message id and stores the private sender key.
 */
export const blocks = pgTable(
  "blocks",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    blockerId: text("blocker_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    blockedUserId: text("blocked_user_id").references(() => user.id, { onDelete: "cascade" }),
    blockedIpHash: varchar("blocked_ip_hash", { length: 64 }),
    sourceMessageId: uuid("source_message_id").references(() => messages.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("blocks_blocker_idx").on(t.blockerId),
    index("blocks_lookup_user_idx").on(t.blockerId, t.blockedUserId),
    index("blocks_lookup_ip_idx").on(t.blockerId, t.blockedIpHash),
    check(
      "blocks_has_target",
      sql`${t.blockedUserId} IS NOT NULL OR ${t.blockedIpHash} IS NOT NULL`,
    ),
  ],
);

export type Message = typeof messages.$inferSelect;

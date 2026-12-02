import { sql } from "drizzle-orm";
import {
  boolean,
  customType,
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

export const bytea = customType<{ data: Buffer; driverData: Buffer }>({
  dataType: () => "bytea",
});

export const accountStatus = pgEnum("account_status", ["active", "suspended", "banned"]);

export const profiles = pgTable(
  "profiles",
  {
    userId: text("user_id")
      .primaryKey()
      .references(() => user.id, { onDelete: "cascade" }),
    /** Canonical, lowercase username. Used in /u/[username] and /send/[username]. */
    username: varchar("username", { length: 24 }).notNull(),
    displayName: varchar("display_name", { length: 50 }).notNull(),
    bio: varchar("bio", { length: 160 }).notNull().default(""),
    /** Prompt shown on the public send page, e.g. "Ask me anything 👀". */
    prompt: varchar("prompt", { length: 120 }).notNull().default("Send me an anonymous message"),
    avatar: bytea("avatar"),
    avatarMime: varchar("avatar_mime", { length: 32 }),
    avatarUpdatedAt: timestamp("avatar_updated_at", { withTimezone: true }),
    acceptingMessages: boolean("accepting_messages").notNull().default(true),
    showPublicAnswers: boolean("show_public_answers").notNull().default(true),
    status: accountStatus("status").notNull().default("active"),
    statusReason: text("status_reason"),
    referredBy: text("referred_by").references(() => user.id, { onDelete: "set null" }),
    onboardedAt: timestamp("onboarded_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("profiles_username_unique").on(t.username),
    index("profiles_status_idx").on(t.status),
    index("profiles_created_idx").on(t.createdAt),
  ],
);

/**
 * A user's shareable anonymous links. The canonical link is /send/[username];
 * each row additionally provides a short, revocable code (/s/[code]) so a user
 * can kill a leaked link without changing their username.
 */
export const anonymousLinks = pgTable(
  "anonymous_links",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    code: varchar("code", { length: 12 }).notNull(),
    active: boolean("active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
  },
  (t) => [
    uniqueIndex("anonymous_links_code_unique").on(t.code),
    index("anonymous_links_user_idx").on(t.userId),
    uniqueIndex("anonymous_links_one_active_per_user")
      .on(t.userId)
      .where(sql`${t.active} = true`),
  ],
);

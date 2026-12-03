import { z } from "zod";
import {
  AI_QUESTION_CATEGORIES,
  AI_REPLY_STYLES,
  LIMITS,
  MESSAGE_CATEGORIES,
  REPORT_REASONS,
  RESERVED_USERNAMES,
  USERNAME_PATTERN,
} from "./constants";
import { STORY_THEME_IDS } from "./story-card/themes";

/** Collapse whitespace runs and strip control characters (keeps newlines). */
export function cleanText(input: string): string {
  return input
    .replace(/[\u0000-\u0009\u000B-\u001F\u007F​-‏‪-‮⁦-⁩]/g, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

const text = (max: number, min = 1) =>
  z
    .string()
    .transform(cleanText)
    .pipe(z.string().min(min, "This can't be empty").max(max, `Keep it under ${max} characters`));

export function normalizeUsername(raw: string): string {
  return raw.trim().replace(/^@/, "").toLowerCase();
}

export type UsernameProblem = "length" | "format" | "reserved";

export function usernameProblem(raw: string): UsernameProblem | null {
  const u = normalizeUsername(raw);
  if (u.length < 3 || u.length > 24) return "length";
  if (!USERNAME_PATTERN.test(u) || /[_.]{2}/.test(u)) return "format";
  if (RESERVED_USERNAMES.has(u)) return "reserved";
  return null;
}

export const usernameSchema = z
  .string()
  .transform(normalizeUsername)
  .superRefine((u, ctx) => {
    const problem = usernameProblem(u);
    if (problem === "length") ctx.addIssue({ code: "custom", message: "Use 3 to 24 characters" });
    if (problem === "format")
      ctx.addIssue({
        code: "custom",
        message: "Letters, numbers, _ and . only. Must start and end with a letter or number",
      });
    if (problem === "reserved") ctx.addIssue({ code: "custom", message: "That username is reserved" });
  });

export const displayNameSchema = text(LIMITS.displayNameMax);
export const bioSchema = text(LIMITS.bioMax, 0);
export const promptSchema = text(LIMITS.promptMax);

export const onboardingSchema = z.object({
  username: usernameSchema,
  displayName: displayNameSchema,
  bio: bioSchema.optional().default(""),
});

export const profileUpdateSchema = z
  .object({
    displayName: displayNameSchema,
    bio: bioSchema,
    prompt: promptSchema,
    username: usernameSchema,
    acceptingMessages: z.boolean(),
    showPublicAnswers: z.boolean(),
  })
  .partial();

export const consentChoiceSchema = z.enum(["anonymous_forever", "reveal_eligible"]);

export const sendMessageSchema = z
  .object({
    username: usernameSchema,
    body: text(LIMITS.messageMax),
    clientNonce: z.string().regex(/^[A-Za-z0-9_-]{16,64}$/, "Invalid request"),
    composeToken: z.string().min(10).max(200),
    /** Honeypot: real users never fill this. */
    website: z.string().max(0).optional().default(""),
    consent: consentChoiceSchema.optional().default("anonymous_forever"),
    /** Must be literally true when consent is reveal_eligible. */
    revealConsentConfirmed: z.boolean().optional().default(false),
    ref: z.string().max(32).optional(),
    /** Code of the post being replied to (/p/[code]). */
    prompt: z.string().regex(/^[a-z0-9]{4,12}$/).optional(),
  })
  .refine((v) => v.consent !== "reveal_eligible" || v.revealConsentConfirmed === true, {
    message: "Please confirm you understand what Reveal-Eligible means",
    path: ["revealConsentConfirmed"],
  });
export type SendMessageInput = z.input<typeof sendMessageSchema>;

export const inboxFilterSchema = z.object({
  filter: z.enum(["all", "unread", "pinned", "archived", "answered"]).default("all"),
  category: z.enum(MESSAGE_CATEGORIES).optional(),
  q: z.string().max(80).optional(),
  prompt: z.uuid().optional(),
  cursor: z.string().max(120).optional(),
});

export const promptCreateSchema = z.object({
  text: text(LIMITS.promptMax),
  theme: z.enum(STORY_THEME_IDS),
});

export const promptUpdateSchema = z.object({ active: z.boolean() });

export const inboxActionSchema = z.object({
  action: z.enum(["read", "unread", "pin", "unpin", "archive", "unarchive"]),
});

export const answerSchema = z.object({
  messageId: z.uuid(),
  body: text(LIMITS.answerMax),
  theme: z.enum(STORY_THEME_IDS),
  showCta: z.boolean(),
  visibility: z.enum(["private", "public"]),
  aiAssisted: z.boolean().optional().default(false),
});

export const answerUpdateSchema = answerSchema.omit({ messageId: true }).partial();

export const reactionSchema = z.object({ kind: z.enum(["love", "laugh", "fire", "wow"]) });

export const shareEventSchema = z.object({
  target: z.enum(["answer", "profile", "link", "prompt"]),
  channel: z.enum([
    "download", "native", "whatsapp", "copy_link", "instagram_export",
    "snapchat_export", "tiktok_export", "x", "facebook", "telegram", "sms",
  ]),
  answerId: z.uuid().optional(),
});

export const reportSchema = z.object({
  targetType: z.enum(["message", "answer", "profile", "prompt"]),
  targetId: z.string().min(1).max(64),
  reason: z.enum(REPORT_REASONS.map((r) => r.value) as [string, ...string[]]),
  details: text(LIMITS.reportDetailsMax, 0).optional().default(""),
});

export const appealSchema = z.object({
  moderationActionId: z.uuid().optional(),
  message: text(LIMITS.appealMax, 10),
});

export const notificationPrefsSchema = z
  .object({
    newMessage: z.boolean(),
    answerReactions: z.boolean(),
    productUpdates: z.boolean(),
  })
  .partial();

export const aiQuestionSchema = z.object({
  category: z.enum(AI_QUESTION_CATEGORIES.map((c) => c.value) as [string, ...string[]]),
});
export const aiReplySchema = z.object({
  messageId: z.uuid(),
  style: z.enum(AI_REPLY_STYLES.map((s) => s.value) as [string, ...string[]]),
  draft: z.string().max(LIMITS.answerMax).optional(),
});

export const passwordSchema = z
  .string()
  .min(8, "Use at least 8 characters")
  .max(128, "That's too long")
  .refine((p) => /[A-Za-z]/.test(p) && /\d/.test(p), "Mix letters and numbers");

export const registerSchema = z.object({
  name: displayNameSchema,
  email: z.email("Enter a valid email").max(254),
  password: passwordSchema,
  acceptTerms: z.literal(true, { error: "Please accept the terms to continue" }),
});

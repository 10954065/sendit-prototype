export const APP_NAME = "Lowkie";
export const APP_SHORT_NAME = "Lowkie";
export const APP_TAGLINE = "Say it lowkie. Answer it loud.";
export const APP_DESCRIPTION =
  "Get anonymous messages from your people, answer them, and turn the best ones into stories.";

export const BRAND_COLORS = {
  coral: "#FF5B37",
  ink: "#16121F",
  cream: "#FFF6EA",
  lime: "#C8F560",
  night: "#120F1A",
} as const;

export const LIMITS = {
  messageMax: 500,
  answerMax: 600,
  bioMax: 160,
  promptMax: 120,
  displayNameMax: 50,
  reportDetailsMax: 500,
  appealMax: 1000,
  avatarMaxBytes: 300 * 1024,
  /** Post photos are downscaled on-device first; this caps the upload itself. */
  postPhotoMaxBytes: 1536 * 1024,
  inboxPageSize: 20,
  /** Messages disappear this long after they arrive unless the recipient replies (keeps the database small). */
  messageLifetimeHours: 48,
  /** Below this many hours left, the inbox warns more loudly. */
  messageExpiringSoonHours: 6,
  feedPageSize: 12,
  /** Minimum ms between the send page rendering and a submission (bot heuristic). */
  minComposeMs: 1500,
  /** A send-form token stays valid for this long. */
  composeTokenTtlMs: 6 * 60 * 60 * 1000,
} as const;

/** Bump when the reveal-eligible wording changes; stored with every consent record. */
export const CONSENT_VERSION = "2026-12-v1";

export const USERNAME_PATTERN = /^[a-z0-9](?:[a-z0-9_.]{1,22})[a-z0-9]$/;

export const RESERVED_USERNAMES = new Set([
  "admin", "administrator", "api", "app", "about", "answers", "auth", "blog", "dashboard", "discover",
  "help", "home", "inbox", "login", "logout", "lowkie", "me", "mod", "moderator", "notifications",
  "onboarding", "privacy", "register", "root", "s", "send", "settings", "signin", "signup", "support",
  "system", "terms", "u", "user", "staff", "official", "team", "security", "guidelines", "null", "undefined",
]);

export const MESSAGE_CATEGORIES = [
  "question", "compliment", "confession", "crush", "feedback", "joke", "other",
] as const;
export type MessageCategory = (typeof MESSAGE_CATEGORIES)[number];

export const REPORT_REASONS = [
  { value: "harassment", label: "Harassment" },
  { value: "threat", label: "Threat or violence" },
  { value: "bullying", label: "Bullying" },
  { value: "sexual", label: "Sexual content" },
  { value: "hate", label: "Hate speech" },
  { value: "self_harm", label: "Self-harm concern" },
  { value: "spam", label: "Spam" },
  { value: "impersonation", label: "Impersonation" },
  { value: "other", label: "Something else" },
] as const;
export type ReportReason = (typeof REPORT_REASONS)[number]["value"];

export const AI_QUESTION_CATEGORIES = [
  { value: "friendship", label: "Friendship", emoji: "🤝" },
  { value: "relationships", label: "Relationships", emoji: "💞" },
  { value: "crushes", label: "Crushes", emoji: "😳" },
  { value: "school", label: "School", emoji: "📚" },
  { value: "work", label: "Work", emoji: "💼" },
  { value: "personal", label: "Personal", emoji: "🪞" },
  { value: "funny", label: "Funny", emoji: "😂" },
  { value: "random", label: "Random", emoji: "🎲" },
  { value: "deep", label: "Deep talk", emoji: "🌊" },
  { value: "secrets", label: "Secrets", emoji: "🤫" },
  { value: "challenges", label: "Challenges", emoji: "🔥" },
] as const;
export type AiQuestionCategory = (typeof AI_QUESTION_CATEGORIES)[number]["value"];

export const AI_REPLY_STYLES = [
  { value: "funny", label: "Funny" },
  { value: "flirty", label: "Flirty" },
  { value: "witty", label: "Witty" },
  { value: "serious", label: "Serious" },
  { value: "friendly", label: "Friendly" },
  { value: "savage", label: "Savage (but kind)" },
  { value: "romantic", label: "Romantic" },
  { value: "short", label: "Short & direct" },
] as const;
export type AiReplyStyle = (typeof AI_REPLY_STYLES)[number]["value"];

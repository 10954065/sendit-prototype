import "server-only";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { nextCookies } from "better-auth/next-js";
import { eq } from "drizzle-orm";
import { APP_NAME } from "@/lib/constants";
import { getDb } from "@/server/db";
import { account, profiles, rateLimit, session, user, verification } from "@/server/db/schema";
import { sendEmail, type EmailMessage } from "@/server/email";
import { passwordChangedTemplate, resetPasswordTemplate, verifyEmailTemplate, welcomeTemplate } from "@/server/email-templates";
import { appUrl, isEmailConfigured, serverEnv } from "@/server/env";
import { getSettings } from "@/server/services/settings";
import { log } from "@/server/log";

function authRateMultiplier(): number {
  const m = Number(process.env.RATE_LIMIT_MULTIPLIER ?? 1);
  return Number.isFinite(m) && m > 0 ? m : 1;
}

/** Courtesy emails (welcome, security notices) must never break the action that triggered them. */
async function sendNotice(kind: string, to: string, template: Omit<EmailMessage, "to">): Promise<void> {
  try {
    await sendEmail({ to, ...template });
  } catch (e) {
    log.error("email.notice_failed", e, { kind });
  }
}

function createAuth() {
  const env = serverEnv();
  if (env.NODE_ENV === "production" && !isEmailConfigured()) {
    log.warn("auth.email_not_configured", { impact: "email verification and password-reset emails are disabled; set RESEND_API_KEY before launch" });
  }
  const m = authRateMultiplier();
  return betterAuth({
    appName: APP_NAME,
    baseURL: appUrl(),
    secret: env.BETTER_AUTH_SECRET,
    trustedOrigins: [appUrl()],
    database: drizzleAdapter(getDb(), {
      provider: "pg",
      schema: { user, session, account, verification, rateLimit },
    }),
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 8,
      maxPasswordLength: 128,
      autoSignIn: true,
      // Only enforce verification when we can actually deliver email.
      requireEmailVerification: isEmailConfigured(),
      revokeSessionsOnPasswordReset: true,
      sendResetPassword: async ({ user: u, url }) => {
        await sendEmail({ to: u.email, ...resetPasswordTemplate(url) });
      },
      onPasswordReset: async ({ user: u }) => {
        await sendNotice("password_reset", u.email, passwordChangedTemplate());
      },
    },
    emailVerification: {
      sendOnSignUp: true,
      autoSignInAfterVerification: true,
      expiresIn: 60 * 60 * 24,
      sendVerificationEmail: async ({ user: u, url }) => {
        await sendEmail({ to: u.email, ...verifyEmailTemplate(url) });
      },
      afterEmailVerification: async (u) => {
        await sendNotice("welcome", u.email, welcomeTemplate());
      },
    },
    session: {
      expiresIn: 60 * 60 * 24 * 30,
      updateAge: 60 * 60 * 24,
      cookieCache: { enabled: true, maxAge: 60 * 5 },
    },
    rateLimit: {
      enabled: env.NODE_ENV === "production",
      storage: "database",
      modelName: "rateLimit",
      window: 60,
      max: Math.ceil(100 * m),
      customRules: {
        "/sign-in/email": { window: 60, max: Math.ceil(6 * m) },
        "/sign-up/email": { window: 3600, max: Math.ceil(10 * m) },
        "/request-password-reset": { window: 3600, max: Math.ceil(5 * m) },
        "/send-verification-email": { window: 3600, max: Math.ceil(5 * m) },
      },
    },
    advanced: {
      cookiePrefix: "lowkie",
      useSecureCookies: env.NODE_ENV === "production" && appUrl().startsWith("https://"),
      defaultCookieAttributes: { sameSite: "lax", httpOnly: true },
      ipAddress: { ipAddressHeaders: ["x-real-ip", "x-forwarded-for"] },
    },
    databaseHooks: {
      user: {
        create: {
          before: async () => {
            const settings = await getSettings();
            if (!settings.registrationOpen) {
              throw new APIError("FORBIDDEN", { message: "Sign-ups are paused right now. Please try again later." });
            }
          },
        },
      },
      session: {
        create: {
          before: async (s) => {
            const profile = await getDb().query.profiles.findFirst({
              where: eq(profiles.userId, s.userId),
              columns: { status: true },
            });
            if (profile?.status === "banned") {
              throw new APIError("FORBIDDEN", { message: "This account has been banned for violating our community guidelines." });
            }
          },
        },
      },
    },
    hooks: {
      // Changing the password from Settings (not the forgot-password flow): send a security notice.
      after: createAuthMiddleware(async (ctx) => {
        if (ctx.path !== "/change-password") return;
        const email = ctx.context.session?.user.email;
        if (email && !(ctx.context.returned instanceof Error)) await sendNotice("password_change", email, passwordChangedTemplate());
      }),
    },
    plugins: [nextCookies()],
  });
}

export type Auth = ReturnType<typeof createAuth>;

const globalForAuth = globalThis as unknown as { __lowkieAuth?: Auth };

export function getAuth(): Auth {
  if (!globalForAuth.__lowkieAuth) globalForAuth.__lowkieAuth = createAuth();
  return globalForAuth.__lowkieAuth;
}

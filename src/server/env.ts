import "server-only";
import { z } from "zod";

/**
 * Server-only environment. Parsed lazily so `next build` does not require
 * runtime secrets, but any request that needs them fails fast with a clear error.
 * Nothing in this file may ever be imported by client components.
 */
const serverEnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
  BETTER_AUTH_SECRET: z.string().min(32, "BETTER_AUTH_SECRET must be at least 32 characters"),
  HASH_SECRET: z.string().optional(),
  NEXT_PUBLIC_APP_URL: z.url().default("http://localhost:3000"),
  GROQ_API_KEY: z.string().optional(),
  GROQ_MODEL: z.string().optional(),
  GROQ_MODERATION_MODEL: z.string().optional(),
  GROQ_BASE_URL: z.url().optional(),
  RESEND_API_KEY: z.string().optional(),
  EMAIL_FROM: z.string().default("Lowkie <no-reply@lowkie.link>"),
  CRON_SECRET: z.string().optional(),
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;

let cached: ServerEnv | undefined;

function emptyToUndefined(source: NodeJS.ProcessEnv): Record<string, string | undefined> {
  return Object.fromEntries(
    Object.entries(source).map(([k, v]) => [k, v === "" ? undefined : v]),
  );
}

export function serverEnv(): ServerEnv {
  if (cached) return cached;
  const parsed = serverEnvSchema.safeParse(emptyToUndefined(process.env));
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ");
    throw new Error(`Invalid server environment: ${issues}`);
  }
  cached = parsed.data;
  return cached;
}

export function hashSecret(): string {
  const env = serverEnv();
  return env.HASH_SECRET ?? env.BETTER_AUTH_SECRET;
}

export function isEmailConfigured(): boolean {
  return Boolean(serverEnv().RESEND_API_KEY);
}

export function appUrl(): string {
  return serverEnv().NEXT_PUBLIC_APP_URL.replace(/\/$/, "");
}

/** Test hook: re-read process.env on next access. */
export function resetServerEnvCache(): void {
  cached = undefined;
}

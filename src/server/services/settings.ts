import "server-only";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/server/db";
import { platformSettings } from "@/server/db/schema";

export const platformSettingsSchema = z.object({
  registrationOpen: z.boolean(),
  maintenanceMode: z.boolean(),
  maintenanceMessage: z.string().max(200),
  messageMaxLength: z.number().int().min(50).max(1000),
  guestMessagesEnabled: z.boolean(),
  aiEnabled: z.boolean(),
  aiModerationEnabled: z.boolean(),
  aiModel: z.string().max(80),
  aiModerationModel: z.string().max(80),
  aiDailyBudgetUsd: z.number().min(0).max(10_000),
  brandTagline: z.string().max(80),
});
export type PlatformSettings = z.infer<typeof platformSettingsSchema>;

export const DEFAULT_SETTINGS: PlatformSettings = {
  registrationOpen: true,
  maintenanceMode: false,
  maintenanceMessage: "Lowkie is getting a quick tune-up. Back shortly!",
  messageMaxLength: 500,
  guestMessagesEnabled: true,
  aiEnabled: true,
  aiModerationEnabled: true,
  aiModel: "",
  aiModerationModel: "",
  aiDailyBudgetUsd: 5,
  brandTagline: "Say it lowkie. Answer it loud.",
};

const SETTINGS_KEY = "platform";
const TTL_MS = 15_000;
let cache: { value: PlatformSettings; at: number } | null = null;

export async function getSettings(): Promise<PlatformSettings> {
  if (cache && Date.now() - cache.at < TTL_MS) return cache.value;
  const row = await getDb().query.platformSettings.findFirst({ where: eq(platformSettings.key, SETTINGS_KEY) });
  const parsed = platformSettingsSchema.partial().safeParse(row?.value ?? {});
  const value = { ...DEFAULT_SETTINGS, ...(parsed.success ? parsed.data : {}) };
  cache = { value, at: Date.now() };
  return value;
}

export async function updateSettings(patch: Partial<PlatformSettings>, actorId: string): Promise<PlatformSettings> {
  const current = await getSettings();
  const next = platformSettingsSchema.parse({ ...current, ...patch });
  await getDb()
    .insert(platformSettings)
    .values({ key: SETTINGS_KEY, value: next, updatedBy: actorId })
    .onConflictDoUpdate({ target: platformSettings.key, set: { value: next, updatedBy: actorId, updatedAt: new Date() } });
  cache = { value: next, at: Date.now() };
  return next;
}

export function clearSettingsCache(): void {
  cache = null;
}

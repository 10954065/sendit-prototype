import { defineConfig, devices } from "@playwright/test";

const PORT = 4747;
export const BASE_URL = `http://localhost:${PORT}`;
const E2E_DB = "postgres://app:app@localhost:5440/lowkie_e2e";

export default defineConfig({
  testDir: "tests/e2e",
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [["list"], ["html", { open: "never" }]],
  use: { baseURL: BASE_URL, trace: "retain-on-failure", screenshot: "only-on-failure" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: [
    { command: "node tests/e2e/mock-groq.mjs", url: "http://localhost:4799", reuseExistingServer: true, timeout: 20_000 },
    {
      command: `npx tsx tests/e2e/prepare-db.ts && node scripts/build-sw.mjs && npx next build && npx next start -p ${PORT}`,
      url: `${BASE_URL}/api/health`,
      reuseExistingServer: false,
      timeout: 420_000,
      env: {
        NEXT_DIST_DIR: ".next-e2e",
        DATABASE_URL: E2E_DB,
        BETTER_AUTH_SECRET: "e2e-secret-e2e-secret-e2e-secret-0123456",
        HASH_SECRET: "e2e-hash",
        NEXT_PUBLIC_APP_URL: BASE_URL,
        GROQ_API_KEY: "e2e-groq-key",
        GROQ_BASE_URL: "http://localhost:4799/openai/v1",
        RATE_LIMIT_MULTIPLIER: "50",
        CRON_SECRET: "e2e-cron",
        RESEND_API_KEY: "",
      },
    },
  ],
});

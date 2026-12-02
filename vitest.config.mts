import path from "node:path";
import { defineConfig } from "vitest/config";

const alias = {
  "@": path.resolve(import.meta.dirname, "src"),
  "server-only": path.resolve(import.meta.dirname, "tests/support/server-only.ts"),
};

export default defineConfig({
  test: {
    projects: [
      {
        resolve: { alias },
        test: { name: "unit", include: ["tests/unit/**/*.test.ts"], environment: "node", setupFiles: ["tests/support/unit-env.ts"] },
      },
      {
        resolve: { alias },
        test: {
          name: "integration",
          include: ["tests/integration/**/*.test.ts"],
          environment: "node",
          setupFiles: ["tests/support/integration-env.ts"],
          globalSetup: ["tests/support/integration-global.ts"],
          fileParallelism: false,
          testTimeout: 30_000,
          hookTimeout: 60_000,
        },
      },
    ],
    coverage: {
      provider: "v8",
      include: ["src/lib/**/*.ts", "src/server/**/*.ts"],
      // Excluded: browser-only modules (canvas, clipboard, share sheet, React hooks) and framework
      // wiring that needs a live Next.js request (Better Auth config, session guards). These are
      // covered end-to-end by the Playwright suite (tests/e2e).
      exclude: [
        "src/server/db/schema/**",
        "src/lib/story-card/render.ts",
        "src/lib/auth-client.ts",
        "src/lib/api-client.ts",
        "src/lib/share.ts",
        "src/lib/use-client-value.ts",
        "src/server/auth/**",
      ],
      reporter: ["text-summary", "text"],
    },
  },
});

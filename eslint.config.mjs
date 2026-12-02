import next from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const config = [
  ...next,
  ...nextTs,
  { ignores: [".next/**", ".next-e2e/**", ".playwright-mcp/**", "public/**", "scripts/sw.template.js", "next-env.d.ts", "node_modules/**", "public/sw.js", "playwright-report/**", "test-results/**", "coverage/**", "drizzle/**"] },
];
export default config;

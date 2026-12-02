/** Stamps the service worker with a build version so every deploy triggers an update prompt. */
import { execSync } from "node:child_process";
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function version() {
  if (process.env.VERCEL_GIT_COMMIT_SHA) return process.env.VERCEL_GIT_COMMIT_SHA.slice(0, 12);
  try {
    return `${execSync("git rev-parse --short HEAD", { stdio: ["ignore", "pipe", "ignore"] }).toString().trim()}-${Date.now().toString(36)}`;
  } catch {
    return Date.now().toString(36);
  }
}

const template = await readFile(path.join(root, "scripts", "sw.template.js"), "utf8");
const v = version();
await writeFile(path.join(root, "public", "sw.js"), template.replace("__VERSION__", v));
process.stdout.write(`Service worker built (version ${v}).\n`);

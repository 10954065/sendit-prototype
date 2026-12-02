import "server-only";

type Level = "info" | "warn" | "error";

/** Minimal structured logger. Never pass message bodies, emails or IPs in `meta`. */
function write(level: Level, event: string, meta?: Record<string, unknown>): void {
  const line = JSON.stringify({ level, event, time: new Date().toISOString(), ...meta });
  if (level === "error") console.error(line);
  else if (level === "warn") console.warn(line);
  else console.info(line);
}

export const log = {
  info: (event: string, meta?: Record<string, unknown>) => write("info", event, meta),
  warn: (event: string, meta?: Record<string, unknown>) => write("warn", event, meta),
  error: (event: string, error: unknown, meta?: Record<string, unknown>) =>
    write("error", event, {
      ...meta,
      error: error instanceof Error ? { name: error.name, message: error.message, stack: error.stack } : String(error),
    }),
};

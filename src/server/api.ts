import "server-only";
import { NextResponse, type NextRequest } from "next/server";
import { ZodError, type ZodType } from "zod";
import { appUrl } from "./env";
import { ApiError } from "./errors";
import { log } from "./log";

export interface ApiEnvelope<T> {
  success: boolean;
  data: T | null;
  error: { code: string; message: string; details?: unknown } | null;
}

export function ok<T>(data: T, init?: ResponseInit): NextResponse<ApiEnvelope<T>> {
  return NextResponse.json({ success: true, data, error: null }, init);
}

export function fail(status: number, code: string, message: string, details?: unknown, headers?: Record<string, string>) {
  return NextResponse.json<ApiEnvelope<null>>(
    { success: false, data: null, error: { code, message, ...(details ? { details } : {}) } },
    { status, headers },
  );
}

const MUTATING = new Set(["POST", "PUT", "PATCH", "DELETE"]);

/**
 * CSRF defence for cookie-authenticated JSON endpoints: browsers always send
 * Origin on cross-site POST/PUT/PATCH/DELETE, so we require it to be ours.
 */
export function isSameOrigin(req: NextRequest): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return req.headers.get("sec-fetch-site") === "same-origin";
  try {
    const o = new URL(origin);
    const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
    return o.host === host || o.origin === new URL(appUrl()).origin;
  } catch {
    return false;
  }
}

/**
 * Client IP for abuse controls. On Vercel, `x-real-ip` is set by the platform and
 * cannot be spoofed by clients, so it wins. `x-forwarded-for` is only a fallback for
 * local/dev setups. If you self-host behind another proxy, make it overwrite x-real-ip.
 */
export function ipFromHeaders(h: Headers): string {
  const real = h.get("x-real-ip")?.trim();
  if (real) return real;
  const fwd = h.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0]?.trim() || "0.0.0.0";
  return "0.0.0.0";
}

export function clientIp(req: Request): string {
  return ipFromHeaders(req.headers);
}

export async function parseJson<T>(req: Request, schema: ZodType<T>): Promise<T> {
  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    throw new ApiError(400, "invalid_json", "Request body must be valid JSON.");
  }
  return schema.parse(raw);
}

export function parseQuery<T>(req: NextRequest, schema: ZodType<T>): T {
  return schema.parse(Object.fromEntries(req.nextUrl.searchParams.entries()));
}

type Ctx = { params: Promise<Record<string, string>> };
type Handler = (req: NextRequest, ctx: Ctx) => Promise<Response>;

/** Wraps a route handler with CSRF checks and consistent error envelopes. */
export function route(handler: Handler, opts: { skipOriginCheck?: boolean } = {}): Handler {
  return async (req, ctx) => {
    try {
      if (MUTATING.has(req.method) && !opts.skipOriginCheck && !isSameOrigin(req)) {
        throw new ApiError(403, "bad_origin", "Cross-site request blocked.");
      }
      return await handler(req, ctx);
    } catch (error) {
      if (error instanceof ApiError) return fail(error.status, error.code, error.message, error.details, error.headers);
      if (error instanceof ZodError) {
        const first = error.issues[0];
        return fail(422, "validation_error", first?.message ?? "Invalid input.", error.issues.map((i) => ({ path: i.path.join("."), message: i.message })));
      }
      log.error("api.unhandled", error, { path: req.nextUrl.pathname, method: req.method });
      return fail(500, "internal_error", "Something went wrong on our side. Please try again.");
    }
  };
}

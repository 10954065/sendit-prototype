"use client";

export interface ApiResult<T> {
  ok: boolean;
  data: T | null;
  error: { code: string; message: string; details?: unknown } | null;
  status: number;
  offline: boolean;
}

/** fetch wrapper for our JSON envelope. Never throws; distinguishes offline from server errors. */
export async function api<T>(path: string, init: RequestInit & { json?: unknown } = {}): Promise<ApiResult<T>> {
  const { json, headers, ...rest } = init;
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    return { ok: false, data: null, status: 0, offline: true, error: { code: "offline", message: "You're offline. Check your connection and try again." } };
  }
  try {
    const res = await fetch(path, {
      ...rest,
      headers: { ...(json !== undefined ? { "Content-Type": "application/json" } : {}), ...headers },
      body: json !== undefined ? JSON.stringify(json) : rest.body,
      credentials: "same-origin",
    });
    const body = (await res.json().catch(() => null)) as { success?: boolean; data?: T; error?: ApiResult<T>["error"] } | null;
    if (!res.ok || !body?.success) {
      return { ok: false, data: null, status: res.status, offline: false, error: body?.error ?? { code: "http_error", message: `Something went wrong (${res.status}).` } };
    }
    return { ok: true, data: (body.data ?? null) as T, error: null, status: res.status, offline: false };
  } catch {
    return { ok: false, data: null, status: 0, offline: true, error: { code: "network", message: "Couldn't reach Lowkie. Check your connection and try again." } };
  }
}

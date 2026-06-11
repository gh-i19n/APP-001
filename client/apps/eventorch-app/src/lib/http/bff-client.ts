/**
 * Lightweight fetch wrapper for Next.js BFF Route Handlers.
 *
 * These are same-origin API routes (e.g. /api/auth/session) that manage the
 * httpOnly session cookie. They are NOT backend API calls and must use
 * native fetch since they share the browser's cookie jar.
 *
 * All backend API calls go through httpClient (HttpAdapter + Axios).
 */
const BFF_PREFIX = "/api/";

async function request<T = unknown>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const url = path.startsWith(BFF_PREFIX) ? path : `${BFF_PREFIX}${path}`;
  const res = await fetch(url, { cache: "no-store", ...init });
  if (!res.ok) {
    throw new Error(`BFF request failed: ${res.status} ${res.statusText}`);
  }
  return res.json() as Promise<T>;
}

export const bffClient = {
  get<T = unknown>(path: string): Promise<T> {
    return request<T>(path);
  },
  post<T = unknown>(path: string, body?: unknown): Promise<T> {
    return request<T>(path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: body ? JSON.stringify(body) : undefined,
    });
  },
  patch<T = unknown>(path: string, body?: unknown): Promise<T> {
    return request<T>(path, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: body ? JSON.stringify(body) : undefined,
    });
  },
  delete(path: string): Promise<void> {
    return request<void>(path, { method: "DELETE" }).catch(() => undefined);
  },
  /** Fire-and-forget — swallows errors. */
  deleteQuiet(path: string): void {
    fetch(`${BFF_PREFIX}${path}`, { method: "DELETE" }).catch(() => {});
  },
};

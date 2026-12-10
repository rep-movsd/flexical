import { createMiddleware } from "hono/factory";
import type { Context } from "hono";
import type { AppEnv } from "./env";
import { checkRateLimit } from "./db/repo";

export interface RateLimitOptions {
  /** Maximum requests allowed per window. */
  limit: number;
  /** Window length in milliseconds. */
  windowMs: number;
  /** Bucket name, so different endpoints keep separate counters. */
  scope: string;
}

/** Start of the fixed window containing `now`. Exported for testing. */
export function windowStart(now: number, windowMs: number): number {
  return Math.floor(now / windowMs) * windowMs;
}

/** Whole seconds until `now` leaves the window starting at `start`. Exported for testing. */
export function retryAfterSeconds(start: number, windowMs: number, now: number): number {
  return Math.max(1, Math.ceil((start + windowMs - now) / 1000));
}

/**
 * Fixed-window rate limiting, stored in D1 so it holds across Worker isolates.
 * Keyed by the signed-in user, else the client IP. Rejected requests only read,
 * so a flood can't amplify database writes.
 *
 * Mount after `loadUser` so `c.var.user` is populated.
 */
export function rateLimit(options: RateLimitOptions) {
  return createMiddleware<AppEnv>(async (c, next) => {
    const blocked = await consumeRateLimit(
      c,
      options.scope,
      callerKey(c),
      options.limit,
      options.windowMs,
    );
    if (blocked) return blocked;
    await next();
  });
}

/**
 * Spend one slot for `scope:key`. Resolves to a `429` response when the caller
 * is over the limit, else `null`. Handlers use this for keys that are only known
 * after parsing the body (e.g. a username).
 */
export async function consumeRateLimit(
  c: Context<AppEnv>,
  scope: string,
  key: string,
  limit: number,
  windowMs: number,
): Promise<Response | null> {
  const now = Date.now();
  const start = windowStart(now, windowMs);
  if (await checkRateLimit(c.env.DB, `${scope}:${key}`, start, limit)) return null;
  c.header("Retry-After", String(retryAfterSeconds(start, windowMs, now)));
  return c.json({ error: "rate_limited", message: "Too many requests. Please slow down." }, 429);
}

/** The signed-in user, else the client IP. */
export function callerKey(c: Context<AppEnv>): string {
  const user = c.get("user");
  if (user) return `u:${user.id}`;
  return `ip:${clientIp(c)}`;
}

/**
 * The client IP as reported by Cloudflare. `CF-Connecting-IP` is set by the edge
 * and can't be spoofed; we deliberately do **not** fall back to
 * `X-Forwarded-For`, which the client controls.
 */
export function clientIp(c: Context<AppEnv>): string {
  return c.req.header("CF-Connecting-IP") ?? "unknown";
}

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
    const key = `${options.scope}:${callerKey(c)}`;
    const now = Date.now();
    const start = windowStart(now, options.windowMs);

    if (!(await checkRateLimit(c.env.DB, key, start, options.limit))) {
      c.header("Retry-After", String(retryAfterSeconds(start, options.windowMs, now)));
      return c.json({ error: "rate_limited", message: "Too many requests. Please slow down." }, 429);
    }

    await next();
  });
}

/** The signed-in user, else the client IP (Cloudflare sets `CF-Connecting-IP`). */
function callerKey(c: Context<AppEnv>): string {
  const user = c.get("user");
  if (user) return `u:${user.id}`;
  const ip = c.req.header("CF-Connecting-IP") ?? c.req.header("x-forwarded-for") ?? "unknown";
  return `ip:${ip}`;
}

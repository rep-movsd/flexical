import { Hono } from "hono";
import type { AppEnv } from "../env";
import { hasRole, ROLES } from "../../shared/roles";
import { rateLimit } from "../rate-limit";

export const feedbackRoutes = new Hono<AppEnv>();

/** Longest message we accept. */
const MAX_LEN = 200;
/** Submissions allowed per device. */
const MAX_PER_DEVICE = 4;
/** Longest device id we accept (defensive). */
const MAX_DEVICE_LEN = 64;
/** Most messages an admin list will return at once. */
const ADMIN_LIMIT = 500;

// The per-device cap is a UX limit (device ids are client-supplied), so also
// throttle writes by caller.
const feedbackLimit = rateLimit({ scope: "feedback", limit: 5, windowMs: 60_000 });

async function countForDevice(db: D1Database, device: string): Promise<number> {
  const row = await db
    .prepare("SELECT COUNT(*) AS n FROM feedback WHERE device = ?")
    .bind(device)
    .first<{ n: number }>();
  return row?.n ?? 0;
}

/** How many submissions the device has left. */
feedbackRoutes.get("/", async (c) => {
  const device = c.req.query("device") ?? "";
  if (!device || device.length > MAX_DEVICE_LEN) {
    return c.json({ error: "invalid_device", message: "Missing device id." }, 400);
  }
  const count = await countForDevice(c.env.DB, device);
  return c.json({ count, remaining: Math.max(0, MAX_PER_DEVICE - count) });
});

/** Store one anonymous message. */
feedbackRoutes.post("/", feedbackLimit, async (c) => {
  const body = await c.req.json().catch(() => null);
  const device = typeof body?.device === "string" ? body.device.trim() : "";
  const message = typeof body?.message === "string" ? body.message.trim() : "";

  if (!device || device.length > MAX_DEVICE_LEN) {
    return c.json({ error: "invalid_device", message: "Missing device id." }, 400);
  }
  if (!message) {
    return c.json({ error: "empty", message: "Write something first." }, 400);
  }
  if (message.length > MAX_LEN) {
    return c.json({ error: "too_long", message: `Keep it under ${MAX_LEN} characters.` }, 400);
  }

  const count = await countForDevice(c.env.DB, device);
  if (count >= MAX_PER_DEVICE) {
    return c.json({ error: "limit", message: "You've already sent all your feedback." }, 429);
  }

  await c.env.DB.prepare(
    "INSERT INTO feedback (id, device, message, created_at) VALUES (?, ?, ?, ?)",
  )
    .bind(crypto.randomUUID(), device, message, Date.now())
    .run();

  return c.json({ ok: true, remaining: Math.max(0, MAX_PER_DEVICE - count - 1) });
});

// --- Admin -----------------------------------------------------------------
// Reviewing and clearing feedback needs the admin role (bit 1).

/** Every feedback message, newest first. Admins only. */
feedbackRoutes.get("/admin", async (c) => {
  const user = c.get("user");
  if (!user || !hasRole(user.roles, ROLES.admin)) {
    return c.json({ error: "forbidden", message: "Admins only." }, 403);
  }
  const { results } = await c.env.DB.prepare(
    "SELECT id, message, created_at FROM feedback ORDER BY created_at DESC LIMIT ?",
  )
    .bind(ADMIN_LIMIT)
    .all<{ id: string; message: string; created_at: number }>();
  return c.json({
    feedback: results.map((r) => ({ id: r.id, message: r.message, createdAt: r.created_at })),
  });
});

/** Delete one feedback message. Admins only. */
feedbackRoutes.delete("/admin/:id", async (c) => {
  const user = c.get("user");
  if (!user || !hasRole(user.roles, ROLES.admin)) {
    return c.json({ error: "forbidden", message: "Admins only." }, 403);
  }
  await c.env.DB.prepare("DELETE FROM feedback WHERE id = ?").bind(c.req.param("id")).run();
  return c.json({ ok: true });
});

/** Delete every feedback message. Admins only. */
feedbackRoutes.delete("/admin", async (c) => {
  const user = c.get("user");
  if (!user || !hasRole(user.roles, ROLES.admin)) {
    return c.json({ error: "forbidden", message: "Admins only." }, 403);
  }
  const result = await c.env.DB.prepare("DELETE FROM feedback").run();
  return c.json({ ok: true, cleared: result.meta.changes ?? 0 });
});

import { Hono } from "hono";
import type { AppEnv } from "../env";

export const feedbackRoutes = new Hono<AppEnv>();

/** Longest message we accept. */
const MAX_LEN = 200;
/** Submissions allowed per device. */
const MAX_PER_DEVICE = 4;
/** Longest device id we accept (defensive). */
const MAX_DEVICE_LEN = 64;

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
feedbackRoutes.post("/", async (c) => {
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

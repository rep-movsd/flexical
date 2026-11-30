import { Hono } from "hono";
import type { AppEnv } from "../env";
import { getDictionary } from "../dictionary";
import { MIN_WORD_LENGTH } from "../../shared/engine";
import { hasRole, ROLES } from "../../shared/roles";

export const wordRoutes = new Hono<AppEnv>();

/** List every word testers have flagged. Testers only. */
wordRoutes.get("/", async (c) => {
  const user = c.get("user");
  if (!user || !hasRole(user.roles, ROLES.tester)) {
    return c.json({ error: "forbidden", message: "Testers only." }, 403);
  }
  const { results } = await c.env.DB.prepare(
    `SELECT w.word AS word, u.username AS username, w.created_at AS created_at
     FROM custom_words w
     LEFT JOIN users u ON u.id = w.added_by
     ORDER BY w.created_at DESC`,
  ).all<{ word: string; username: string | null; created_at: number }>();
  return c.json({
    words: results.map((r) => ({ word: r.word, username: r.username, createdAt: r.created_at })),
  });
});

/**
 * Flag a word a tester thinks should be accepted. Testers only. The word is
 * stored in custom_words for later review — it does NOT change the live
 * dictionary yet.
 */
wordRoutes.post("/", async (c) => {
  const user = c.get("user");
  if (!user || !hasRole(user.roles, ROLES.tester)) {
    return c.json({ error: "forbidden", message: "Testers only." }, 403);
  }

  const body = await c.req.json().catch(() => null);
  const word = (typeof body?.word === "string" ? body.word : "").trim().toLowerCase();
  if (word.length < MIN_WORD_LENGTH || !/^[a-z]+$/.test(word)) {
    return c.json({ error: "invalid_word", message: "Not a valid word." }, 400);
  }
  if (getDictionary().has(word)) {
    return c.json({ word, flagged: false, reason: "already" });
  }

  await c.env.DB.prepare(
    "INSERT OR IGNORE INTO custom_words (word, added_by, created_at) VALUES (?, ?, ?)",
  )
    .bind(word, user.id, Date.now())
    .run();

  return c.json({ word, flagged: true });
});

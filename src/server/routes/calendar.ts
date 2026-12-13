import { Hono } from "hono";
import type { AppEnv } from "../env";
import { gameDate } from "../time";
import { getDictionary } from "../dictionary";
import {
  allowedLetters,
  countAnswersByLength,
  MIN_WORD_LENGTH,
  pickSeed,
  toLetterSet,
  totalAnswers,
  type AnswerCount,
} from "../../shared/engine";
import { dayAfter, monthOf } from "../../shared/calendar";
import { rateLimit } from "../rate-limit";
import { gamesInRange, latestPlayDate, playsInRange, revealsInRange } from "../db/repo";
import type { CalendarDay, CalendarResponse } from "../../shared/types";

export const calendarRoutes = new Hono<AppEnv>();

// Ungenerated days trigger a dictionary scan per day, so cap the frequency.
const calendarLimit = rateLimit({ scope: "calendar", limit: 60, windowMs: 60_000 });

const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/;

/** The last calendar date in a YYYY-MM month. */
function monthEnd(month: string): string {
  const [year, m] = month.split("-").map(Number);
  const last = new Date(Date.UTC(year, m, 0)).getUTCDate();
  return `${month}-${String(last).padStart(2, "0")}`;
}

/**
 * One month of calendar data: for each playable day, the game's answer total
 * (how tough it is) and the viewer's run, plus their most recent played date.
 * Totals for days with no stored game are computed on the fly (read-only).
 */
calendarRoutes.get("/", calendarLimit, async (c) => {
  const today = gameDate();
  const requested = c.req.query("month") ?? monthOf(today);
  const month = MONTH_RE.test(requested) ? requested : monthOf(today);

  const start = `${month}-01`;
  const from = start;
  const end = monthEnd(month);
  const to = end > today ? today : end;

  const db = c.env.DB;
  const user = c.get("user");
  const lastPlayed = user ? await latestPlayDate(db, user.id) : null;

  if (from > to) {
    const empty: CalendarResponse = { month, maxDate: today, lastPlayed, days: [] };
    return c.json(empty);
  }

  const [gameRows, playRows, revealRows] = await Promise.all([
    gamesInRange(db, from, to),
    user ? playsInRange(db, user.id, from, to) : Promise.resolve([]),
    user ? revealsInRange(db, user.id, from, to) : Promise.resolve([]),
  ]);
  const revealed = new Set(revealRows);

  const totals = new Map<string, number>();
  for (const row of gameRows) {
    totals.set(row.id, totalAnswers(JSON.parse(row.answer_counts_json || "[]") as AnswerCount[]));
  }
  const plays = new Map(playRows.map((row) => [row.game_id, row]));

  const dict = getDictionary();
  const days: CalendarDay[] = [];
  for (let date = from; date <= to; date = dayAfter(date)) {
    let total = totals.get(date);
    if (total === undefined) {
      // No stored game for this day yet — compute its canonical rack's total.
      const allowed = toLetterSet(allowedLetters(pickSeed(date, dict)));
      total = totalAnswers(countAnswersByLength(allowed, dict, MIN_WORD_LENGTH));
    }
    const play = plays.get(date);
    days.push({
      date,
      total,
      play: play
        ? {
            score: play.score,
            wordsFound: play.words_found,
            harePlayed: play.hare_played === 1,
            crown: total > 0 && play.words_found >= total,
          }
        : null,
      revealed: revealed.has(date),
    });
  }

  const response: CalendarResponse = { month, maxDate: today, lastPlayed, days };
  return c.json(response);
});

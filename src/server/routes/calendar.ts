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
import {
  dayTotalsInRange,
  gamesInRange,
  insertDayTotals,
  latestPlayDate,
  playsInRange,
  revealsInRange,
} from "../db/repo";
import type { CalendarDay, CalendarResponse } from "../../shared/types";

export const calendarRoutes = new Hono<AppEnv>();

// Ungenerated days trigger a dictionary scan per day, so cap the frequency.
const calendarLimit = rateLimit({ scope: "calendar", limit: 60, windowMs: 60_000 });

/** In-isolate memo of computed day totals, so repeat requests skip the scan. */
const dayTotalMemo = new Map<string, number>();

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
 * A day's total comes from its stored game row, else the `day_totals` cache;
 * only genuinely new days are computed (once) and then cached.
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

  const [gameRows, playRows, revealRows, cachedTotals] = await Promise.all([
    gamesInRange(db, from, to),
    user ? playsInRange(db, user.id, from, to) : Promise.resolve([]),
    user ? revealsInRange(db, user.id, from, to) : Promise.resolve([]),
    dayTotalsInRange(db, from, to),
  ]);
  const revealed = new Set(revealRows);

  // A game row is authoritative; otherwise fall back to the persisted cache.
  const totals = new Map<string, number>();
  for (const row of gameRows) {
    totals.set(row.id, totalAnswers(JSON.parse(row.answer_counts_json || "[]") as AnswerCount[]));
  }
  for (const row of cachedTotals) {
    if (!totals.has(row.date)) totals.set(row.date, row.total);
  }
  const plays = new Map(playRows.map((row) => [row.game_id, row]));

  // The dictionary is only needed to compute a genuinely new day, so parse it
  // lazily — a fully cached month never touches it.
  let dict: ReturnType<typeof getDictionary> | null = null;
  const computed: { date: string; total: number }[] = [];
  const days: CalendarDay[] = [];
  for (let date = from; date <= to; date = dayAfter(date)) {
    let total = totals.get(date);
    if (total === undefined) {
      total = dayTotalMemo.get(date);
      if (total === undefined) {
        // New day: compute its canonical rack's total once, then cache it.
        dict ??= getDictionary();
        const allowed = toLetterSet(allowedLetters(pickSeed(date, dict)));
        total = totalAnswers(countAnswersByLength(allowed, dict, MIN_WORD_LENGTH));
        dayTotalMemo.set(date, total);
        computed.push({ date, total });
      }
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
  if (computed.length > 0) await insertDayTotals(db, computed);

  const response: CalendarResponse = { month, maxDate: today, lastPlayed, days };
  return c.json(response);
});

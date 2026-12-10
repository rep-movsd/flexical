import { Hono } from "hono";
import type { AppEnv } from "../env";
import { getDictionary } from "../dictionary";
import { ensureGame } from "../games";
import { gameDate } from "../time";
import { MIN_GAME_DATE, REVEAL_LOCKS } from "../config";
import { rateLimit } from "../rate-limit";
import {
  classifyWords,
  computeBadgeWords,
  computeBadges,
  computeK,
  countWordsByLength,
  hareBoundary,
  listAnswers,
  MIN_WORD_LENGTH,
  scoreWords,
  toLetterSet,
  totalAnswers,
  type Badges,
} from "../../shared/engine";
import type { Board } from "../../shared/types";
import type { GameRow } from "../db/repo";
import {
  gameLeaderboard,
  getGame,
  getPlay,
  getRevealKind,
  getUserByUsername,
  hasRevealed,
  insertReveal,
  countUserPlays,
  playerRank,
  upsertPlay,
  wordsOf,
} from "../db/repo";

export const gameRoutes = new Hono<AppEnv>();

/** A date is playable if it is a real YYYY-MM-DD within [MIN_GAME_DATE, today]. */
function playableDate(id: string, today: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(id) && id >= MIN_GAME_DATE && id <= today;
}

function parseBoard(value: string | undefined): Board {
  return value === "hares" ? "hares" : "tortoises";
}

// One action per second per player — the fastest a human can click. The client
// already debounces saves to ~1s, so normal play never trips these. Separate
// scopes so a save can't block a peek (and vice versa).
const saveLimit = rateLimit({ scope: "games:save", limit: 1, windowMs: 1000 });
const peekLimit = rateLimit({ scope: "games:peek", limit: 1, windowMs: 1000 });
const revealLimit = rateLimit({ scope: "games:reveal", limit: 1, windowMs: 1000 });

/** Most words we'll accept in one save (a rack can't produce much more). */
const MAX_WORDS = 1000;

function gameView(game: GameRow) {
  return {
    id: game.id,
    date: game.date,
    letters: game.letters.split(""),
    longestSeedLength: game.longest_seed_length,
    shortestSeedLength: game.shortest_seed_length,
    k: computeK(game.longest_seed_length),
    /** Precomputed number of valid answers per word length. */
    counts: JSON.parse(game.answer_counts_json || "[]") as { length: number; count: number }[],
  };
}

/**
 * The signed-in player's state for a game. A game is open indefinitely; it locks
 * when the player reveals the answers or peeks at another player's words.
 */
async function meView(db: D1Database, game: GameRow, user: { id: string } | null) {
  if (!user) return null;
  const gamesPlayed = await countUserPlays(db, user.id);
  const play = await getPlay(db, user.id, game.id);
  const revealKind = await getRevealKind(db, user.id, game.id);
  const revealed = revealKind !== null;
  // Only an answers-reveal lets the player see every missed word again later.
  const revealedAnswers =
    revealKind === "reveal"
      ? listAnswers(toLetterSet(game.letters.split("")), getDictionary(), MIN_WORD_LENGTH)
      : null;

  if (!play) {
    return {
      played: false,
      revealed,
      locked: revealed,
      score: 0,
      bestScore: 0,
      words: [] as string[],
      badges: computeBadges([], game.seed_a),
      badgeWords: computeBadgeWords([], game.seed_a),
      gamesPlayed,
      hareScore: 0,
      hareCount: 0,
      harePlayed: false,
      revealedAnswers,
    };
  }

  const words = wordsOf(play);
  return {
    played: true,
    revealed,
    locked: revealed,
    score: play.score,
    bestScore: play.score,
    words,
    badges: computeBadges(words, game.seed_a),
    badgeWords: computeBadgeWords(words, game.seed_a),
    gamesPlayed,
    hareScore: play.hare_score,
    hareCount: play.hare_count,
    harePlayed: play.hare_played === 1,
    revealedAnswers,
  };
}

// --- Routes (order matters: literal paths before ":id") ---------------------

gameRoutes.get("/today", async (c) => {
  const db = c.env.DB;
  const game = await ensureGame(db, gameDate());
  return c.json({ game: gameView(game), me: await meView(db, game, c.get("user")) });
});

/**
 * Auto-save the player's word set. Words only ever accumulate, so the stored run
 * is the union of what we already had and the (validated) incoming words.
 * Anonymous players get a validation + badge response but nothing is stored.
 *
 * `hareCount` (optional) is the client's timed boundary: the first N words were
 * found during the 3-minute window. The timer is client-side; the server just
 * records the boundary and scores it.
 */
gameRoutes.post("/:id/words", saveLimit, async (c) => {
  const db = c.env.DB;
  const user = c.get("user");
  const id = c.req.param("id");
  const today = gameDate();

  const game = await getGame(db, id);
  if (!game) return c.json({ error: "not_found" }, 404);
  if (id > today) return c.json({ error: "future_game", message: "That game isn't available yet." }, 403);
  if (id < MIN_GAME_DATE) return c.json({ error: "invalid_date", message: "That game date is out of range." }, 400);
  if (user && (await hasRevealed(db, user.id, id))) {
    return c.json({ error: "revealed", message: "You revealed this game, so it's locked." }, 403);
  }

  const body = await c.req.json().catch(() => null);
  const raw: unknown[] = Array.isArray(body?.words) ? body.words : [];
  // Bound the per-request work: a real rack yields at most a few hundred words.
  if (raw.length > MAX_WORDS) {
    return c.json({ error: "too_many_words", message: `Send at most ${MAX_WORDS} words.` }, 400);
  }
  const submitted = raw.filter((word): word is string => typeof word === "string");
  const hareCountRaw =
    typeof body?.hareCount === "number" && Number.isFinite(body.hareCount)
      ? Math.max(0, Math.trunc(body.hareCount))
      : null;

  const allowed = toLetterSet(game.letters.split(""));
  const k = computeK(game.longest_seed_length);
  const result = classifyWords(submitted, allowed, getDictionary(), k);

  let words = result.accepted;
  let score = result.score;
  let persisted = false;
  let hareScore = 0;
  let hareCount = 0;
  let harePlayed = 0;

  if (user) {
    const existing = await getPlay(db, user.id, id);
    const merged = existing ? wordsOf(existing) : [];
    const seen = new Set(merged);
    for (const word of result.accepted) {
      if (!seen.has(word)) {
        seen.add(word);
        merged.push(word);
      }
    }
    words = merged;
    score = scoreWords(merged, k);

    // Hare boundary. The timer is client-side, so the server bounds it with its
    // own clock: the run starts on the first timed save, and the boundary may
    // only grow while that 3-minute window is open. Late, repeated bumps are
    // ignored, so words submitted long after can't inflate the hare score.
    const now = Date.now();
    const boundary = hareBoundary({
      raw: hareCountRaw,
      total: merged.length,
      prevCount: existing?.hare_count ?? 0,
      prevPlayed: existing?.hare_played ?? 0,
      prevStartedAt: existing?.hare_started_at ?? 0,
      now,
    });
    hareCount = boundary.count;
    harePlayed = boundary.played;
    hareScore = hareCount > 0 ? scoreWords(merged.slice(0, hareCount), k) : 0;

    await upsertPlay(db, {
      user_id: user.id,
      game_id: id,
      words_json: JSON.stringify(merged),
      score,
      words_found: merged.length,
      hare_count: hareCount,
      hare_score: hareScore,
      hare_played: harePlayed,
      hare_started_at: boundary.startedAt,
      finished_at: now,
    });
    persisted = true;
  }

  return c.json({
    accepted: result.accepted,
    rejected: result.rejected,
    score,
    badges: computeBadges(words, game.seed_a),
    badgeWords: computeBadgeWords(words, game.seed_a),
    words,
    bestScore: score,
    locked: false,
    persisted,
    hareScore,
    hareCount,
    harePlayed: harePlayed === 1,
  });
});

gameRoutes.get("/:id/leaderboard", async (c) => {
  const db = c.env.DB;
  const id = c.req.param("id");
  const board = parseBoard(c.req.query("board"));
  if (!playableDate(id, gameDate())) return c.json({ error: "invalid_date" }, 400);

  const game = await ensureGame(db, id);
  const total = totalAnswers(
    JSON.parse(game.answer_counts_json || "[]") as { length: number; count: number }[],
  );
  // A crown for anyone who found every answer — on the board matching when they
  // did it (hares if the whole run was inside the timed window, else tortoises).
  const crownFor = (row: { words_found: number; hare_count: number }): boolean => {
    if (total <= 0 || row.words_found < total) return false;
    const inHare = row.hare_count >= total;
    return board === "hares" ? inHare : !inHare;
  };

  const rows = await gameLeaderboard(db, game.id, 10, board);
  const top = rows.map((row, index) => ({
    rank: index + 1,
    username: row.username,
    score: board === "hares" ? row.hare_score : row.score,
    wordsFound: row.words_found,
    badges: computeBadges(wordsOf(row), game.seed_a) as Badges,
    hareScore: row.hare_score,
    harePlayed: row.hare_played === 1,
    crown: crownFor(row),
  }));

  // The current player, if they have a run that isn't already in the top 10.
  const user = c.get("user");
  let me = null;
  if (user) {
    const ranked = await playerRank(db, game.id, user.id, board);
    if (ranked && ranked.rank > top.length) {
      me = {
        rank: ranked.rank,
        username: ranked.username,
        score: board === "hares" ? ranked.hare_score : ranked.score,
        wordsFound: ranked.words_found,
        badges: computeBadges(wordsOf(ranked), game.seed_a) as Badges,
        hareScore: ranked.hare_score,
        harePlayed: ranked.hare_played === 1,
        crown: crownFor(ranked),
      };
    }
  }

  return c.json({ game: gameView(game), board, top, me });
});

/**
 * Peek at another player's words for a game. Without a `words: true` body this
 * only reports how many words they found at each length (the progress bars) and
 * does not lock anything. Asking for the words themselves records a permanent
 * lock for the requester (while REVEAL_LOCKS is enabled).
 */
gameRoutes.post("/:id/peek/:username", peekLimit, async (c) => {
  const db = c.env.DB;
  const game = await getGame(db, c.req.param("id"));
  if (!game) return c.json({ error: "not_found" }, 404);

  const target = await getUserByUsername(db, c.req.param("username"));
  if (!target) return c.json({ error: "user_not_found" }, 404);

  const play = await getPlay(db, target.id, game.id);
  if (!play) return c.json({ error: "no_run" }, 404);

  const body = await c.req.json().catch(() => null);
  const wantWords = body?.words === true;

  const requester = c.get("user");
  const isSelf = requester?.id === target.id;
  const locked = wantWords && REVEAL_LOCKS && !isSelf;
  if (locked && requester) await insertReveal(db, requester.id, game.id, "peek");

  const words = wordsOf(play);
  return c.json({
    username: target.username,
    score: play.score,
    badges: computeBadges(words, game.seed_a),
    words: wantWords ? words : [],
    counts: countWordsByLength(words),
    totals: JSON.parse(game.answer_counts_json || "[]") as { length: number; count: number }[],
    locked,
  });
});

/**
 * Reveal every valid answer for a game ("cheat"), and — when REVEAL_LOCKS is on
 * — permanently lock the game for the requester. The client shows the words the
 * player missed.
 */
gameRoutes.post("/:id/reveal", revealLimit, async (c) => {
  const db = c.env.DB;
  const game = await getGame(db, c.req.param("id"));
  if (!game) return c.json({ error: "not_found" }, 404);

  const requester = c.get("user");
  const locked = REVEAL_LOCKS;
  if (locked && requester) await insertReveal(db, requester.id, game.id, "reveal");

  const answers = listAnswers(
    toLetterSet(game.letters.split("")),
    getDictionary(),
    MIN_WORD_LENGTH,
  );
  return c.json({ answers, locked });
});

gameRoutes.get("/:id", async (c) => {
  const db = c.env.DB;
  const id = c.req.param("id");
  if (!playableDate(id, gameDate())) return c.json({ error: "invalid_date" }, 400);
  const game = await ensureGame(db, id);
  return c.json({ game: gameView(game), me: await meView(db, game, c.get("user")) });
});

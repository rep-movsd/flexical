// Shapes shared by the client and the Worker. Keep this file free of any
// browser- or Worker-specific types. Domain types that the engine already owns
// (badges, timeline) are re-exported rather than duplicated.

import type { AnswerCount } from "./engine/answers";
import type { BadgeKind, BadgeWords, Badges } from "./engine/badges";

export type { AnswerCount, BadgeKind, BadgeWords, Badges };

/** A user as exposed over the API (never includes password material). */
export interface PublicUser {
  id: string;
  username: string;
  createdAt: number;
  /** Bitfield of role flags (see shared/roles.ts). */
  roles: number;
}

/** The puzzle as sent to the client. Seed words are never included. */
export interface GameView {
  id: string;
  date: string;
  letters: string[];
  longestSeedLength: number;
  shortestSeedLength: number;
  /** Scoring constant K derived from longestSeedLength. */
  k: number;
  /** Precomputed number of valid answers per word length. */
  counts: AnswerCount[];
}

/** The current player's state for a game. Words keep their find order. */
export interface MeView {
  played: boolean;
  revealed: boolean;
  locked: boolean;
  score: number;
  bestScore: number;
  words: string[];
  badges: Badges;
  badgeWords: BadgeWords;
  /** Total games this player has recorded a run for. */
  gamesPlayed: number;
  /** Timed (hare) score for this game, if the player attempted the timer. */
  hareScore: number;
  /** Number of leading words that were found during the timed window. */
  hareCount: number;
  /** Whether the player used the timed attempt for this game. */
  harePlayed: boolean;
  /**
   * Every answer for the game, but only when the player locked it by revealing
   * the answers (so the missed words can be shown again on reopen). Null
   * otherwise.
   */
  revealedAnswers: string[] | null;
}

export interface GameResponse {
  game: GameView;
  me: MeView | null;
}

/** Result of auto-saving the player's word set for a game. */
export interface SaveResult {
  accepted: string[];
  rejected: { word: string; reason: string }[];
  score: number;
  badges: Badges;
  badgeWords: BadgeWords;
  words: string[];
  bestScore: number;
  locked: boolean;
  /** True when the words were written to the player's saved run. */
  persisted: boolean;
  hareScore: number;
  hareCount: number;
  harePlayed: boolean;
}

/** Which leaderboard variant. */
export type Board = "hares" | "tortoises";

export interface LeaderboardRow {
  rank: number;
  username: string;
  score: number;
  wordsFound: number;
  badges: Badges;
  hareScore: number;
  harePlayed: boolean;
  /** Found every answer for the day (on this board's timing). */
  crown: boolean;
  /** The player has locked this game (peeked their words or revealed). */
  revealed: boolean;
}

/** A game board: the top rows plus the viewer's own row if outside the top. */
export interface GameLeaderboardResponse {
  game: GameView;
  top: LeaderboardRow[];
  me: LeaderboardRow | null;
}

/** A row on the all-time leaderboard. */
export interface AllTimeRow {
  rank: number;
  username: string;
  total: number;
  games: number;
  avg: number;
}

export type AllTimeSort = "points" | "games" | "avg";

/** One daily score in a player's history. */
export interface OpponentScoreRow {
  date: string;
  score: number;
  wordsFound: number;
  badges: Badges;
  hareScore: number;
  harePlayed: boolean;
}

export interface OpponentResponse {
  username: string;
  total: number;
  games: number;
  rows: OpponentScoreRow[];
}

/** The words revealed when peeking at another player's run. */
export interface PeekResult {
  username: string;
  score: number;
  badges: Badges;
  /** The player's words; empty unless the peek asked for them (which locks). */
  words: string[];
  /** Per-length counts of the words this player found (for the bars). */
  counts: AnswerCount[];
  /** Per-length totals for the game. */
  totals: AnswerCount[];
  locked: boolean;
}

/** Every valid answer for a game, revealed by "cheating". */
export interface RevealResult {
  answers: string[];
  locked: boolean;
}

/** A word a tester flagged for the dictionary. */
export interface FlaggedWord {
  word: string;
  /** Username of the flagger, if still known. */
  username: string | null;
  createdAt: number;
}

/** One brief sense of a word, from the public dictionary lookup. */
export interface Definition {
  partOfSpeech: string;
  definition: string;
  example?: string;
}

/** The result of looking a word up in the dictionary. */
export interface DefineResult {
  word: string;
  definitions: Definition[];
}

/** One anonymous feedback message, as seen by an admin. */
export interface FeedbackEntry {
  id: string;
  message: string;
  createdAt: number;
}

/** The viewer's run on one calendar day. */
export interface CalendarPlay {
  score: number;
  wordsFound: number;
  harePlayed: boolean;
  /** Found every answer for that day. */
  crown: boolean;
}

/** One day shown in the calendar: its answer total (toughness) and any run. */
export interface CalendarDay {
  /** YYYY-MM-DD. */
  date: string;
  /** Total valid answers for the day's game (fewer = tougher). */
  total: number;
  /** The viewer's run, or null if they didn't play. */
  play: CalendarPlay | null;
  /** The viewer revealed (or peeked and locked) this game. */
  revealed: boolean;
}

/** A month of calendar data for the viewer. */
export interface CalendarResponse {
  /** The requested month, YYYY-MM. */
  month: string;
  /** Latest playable date (today). */
  maxDate: string;
  /** The viewer's most recent played date, if any. */
  lastPlayed: string | null;
  days: CalendarDay[];
}

export interface ApiError {
  error: string;
  message?: string;
}

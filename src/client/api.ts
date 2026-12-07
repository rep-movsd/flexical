import type {
  AllTimeRow,
  AllTimeSort,
  ApiError,
  Board,
  CalendarResponse,
  DefineResult,
  FeedbackEntry,
  FlaggedWord,
  GameLeaderboardResponse,
  GameResponse,
  OpponentResponse,
  PeekResult,
  PublicUser,
  RevealResult,
  SaveResult,
} from "../shared/types";

export class ApiRequestError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message?: string,
  ) {
    super(message ?? code);
    this.name = "ApiRequestError";
  }
}

/** Same-origin JSON client. Session auth rides on an httpOnly cookie. */
export class Api {
  constructor(private readonly base = "") {}

  private async request<T>(
    method: string,
    path: string,
    body?: unknown,
    signal?: AbortSignal,
  ): Promise<T> {
    const headers: Record<string, string> = {};
    if (body !== undefined) headers["Content-Type"] = "application/json";

    const response = await fetch(this.base + path, {
      method,
      credentials: "same-origin",
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal,
    });

    const data = response.status === 204 ? null : await response.json().catch(() => null);

    if (!response.ok) {
      const err = (data ?? {}) as ApiError;
      const fallback =
        response.status >= 500
          ? `Server error (HTTP ${response.status})`
          : `Request failed (HTTP ${response.status})`;
      throw new ApiRequestError(
        response.status,
        err.error ?? "request_failed",
        err.message ?? fallback,
      );
    }
    return data as T;
  }

  async getSession(): Promise<PublicUser | null> {
    const { user } = await this.request<{ user: PublicUser | null }>("GET", "/api/auth/me");
    return user;
  }

  async register(username: string, password: string): Promise<PublicUser> {
    const { user } = await this.request<{ user: PublicUser }>("POST", "/api/auth/register", {
      username,
      password,
    });
    return user;
  }

  async login(username: string, password: string): Promise<PublicUser> {
    const { user } = await this.request<{ user: PublicUser }>("POST", "/api/auth/login", {
      username,
      password,
    });
    return user;
  }

  async logout(): Promise<void> {
    await this.request<{ ok: true }>("POST", "/api/auth/logout");
  }

  getTodayGame(): Promise<GameResponse> {
    return this.request<GameResponse>("GET", "/api/games/today");
  }

  getGame(id: string): Promise<GameResponse> {
    return this.request<GameResponse>("GET", `/api/games/${encodeURIComponent(id)}`);
  }

  saveWords(id: string, words: string[], hareCount?: number): Promise<SaveResult> {
    return this.request<SaveResult>("POST", `/api/games/${encodeURIComponent(id)}/words`, {
      words,
      ...(hareCount !== undefined ? { hareCount } : {}),
    });
  }

  getGameLeaderboard(
    id: string,
    board: Board = "tortoises",
    signal?: AbortSignal,
  ): Promise<GameLeaderboardResponse> {
    return this.request<GameLeaderboardResponse>(
      "GET",
      `/api/games/${encodeURIComponent(id)}/leaderboard?board=${board}`,
      undefined,
      signal,
    );
  }

  /** Peek at another player's words for a game. `words` reveals them (and locks). */
  peek(id: string, username: string, words = false): Promise<PeekResult> {
    return this.request<PeekResult>(
      "POST",
      `/api/games/${encodeURIComponent(id)}/peek/${encodeURIComponent(username)}`,
      words ? { words: true } : {},
    );
  }

  /** Reveal every valid answer for a game (locks it). */
  revealAnswers(id: string): Promise<RevealResult> {
    return this.request<RevealResult>("POST", `/api/games/${encodeURIComponent(id)}/reveal`);
  }

  async getAllTime(
    sort: AllTimeSort = "points",
    board: Board = "tortoises",
    signal?: AbortSignal,
  ): Promise<AllTimeRow[]> {
    const { rows } = await this.request<{ rows: AllTimeRow[] }>(
      "GET",
      `/api/leaderboard/alltime?sort=${sort}&board=${board}`,
      undefined,
      signal,
    );
    return rows;
  }

  getOpponentScores(username: string, signal?: AbortSignal): Promise<OpponentResponse> {
    return this.request<OpponentResponse>(
      "GET",
      `/api/users/${encodeURIComponent(username)}/scores`,
      undefined,
      signal,
    );
  }

  /** A month of calendar data (answer totals + the viewer's runs). */
  getCalendar(month: string, signal?: AbortSignal): Promise<CalendarResponse> {
    return this.request<CalendarResponse>(
      "GET",
      `/api/calendar?month=${encodeURIComponent(month)}`,
      undefined,
      signal,
    );
  }

  /** Flag a word for the dictionary (testers only). */
  flagWord(word: string): Promise<{ word: string; flagged: boolean }> {
    return this.request<{ word: string; flagged: boolean }>("POST", "/api/words", { word });
  }

  /** Look a word up in the public dictionary (brief definitions). */
  define(word: string): Promise<DefineResult> {
    return this.request<DefineResult>("GET", `/api/define?word=${encodeURIComponent(word)}`);
  }

  /** List every word testers have flagged (testers only). */
  async listFlaggedWords(): Promise<FlaggedWord[]> {
    const { words } = await this.request<{ words: FlaggedWord[] }>("GET", "/api/words");
    return words;
  }

  /** How many feedback submissions this device has left. */
  feedbackStatus(device: string): Promise<{ count: number; remaining: number }> {
    return this.request<{ count: number; remaining: number }>(
      "GET",
      `/api/feedback?device=${encodeURIComponent(device)}`,
    );
  }

  /** Send anonymous feedback. */
  sendFeedback(device: string, message: string): Promise<{ ok: true; remaining: number }> {
    return this.request<{ ok: true; remaining: number }>("POST", "/api/feedback", {
      device,
      message,
    });
  }

  /** List every feedback message (admins only). */
  async listFeedback(): Promise<FeedbackEntry[]> {
    const { feedback } = await this.request<{ feedback: FeedbackEntry[] }>(
      "GET",
      "/api/feedback/admin",
    );
    return feedback;
  }

  /** Delete one feedback message (admins only). */
  deleteFeedback(id: string): Promise<{ ok: true }> {
    return this.request<{ ok: true }>("DELETE", `/api/feedback/admin/${encodeURIComponent(id)}`);
  }

  /** Delete every feedback message (admins only); returns how many were removed. */
  async clearFeedback(): Promise<number> {
    const { cleared } = await this.request<{ ok: true; cleared: number }>(
      "DELETE",
      "/api/feedback/admin",
    );
    return cleared;
  }
}

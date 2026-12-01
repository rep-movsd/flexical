import { Component } from "preact";
import { route } from "preact-router";
import { AppContext, type AppContextValue } from "../context";
import { gameDateString } from "../time";
import type { AllTimeRow, Board, LeaderboardRow } from "../../shared/types";
import { BadgeIcon } from "./BadgeIcons";
import { Modal } from "./Modal";

/** Earliest game date (mirrors the server's MIN_GAME_DATE). */
const MIN_DATE = "2026-01-01";

type Mode = "day" | "all";

interface Props {
  /** Today's game id, used as the initial date. */
  gameId: string;
}

interface Peeked {
  username: string;
  score: number;
  words: string[];
}

interface State {
  mode: Mode;
  date: string;
  board: Board;
  loading: boolean;
  error: string | null;
  top: LeaderboardRow[];
  me: LeaderboardRow | null;
  rows: AllTimeRow[];
  confirming: string | null;
  peeked: Peeked | null;
  peeking: boolean;
}

/**
 * Drawer leaderboard: a day's board (with a date picker + peek) or the all-time
 * board, toggled with "All time".
 */
export class MobileLeaderboardPanel extends Component<Props, State> {
  static contextType = AppContext;

  state: State = {
    mode: "day",
    date: this.props.gameId,
    board: "tortoises",
    loading: true,
    error: null,
    top: [],
    me: null,
    rows: [],
    confirming: null,
    peeked: null,
    peeking: false,
  };
  private alive = true;

  componentDidMount(): void {
    this.load();
  }

  componentWillUnmount(): void {
    this.alive = false;
  }

  private load(): void {
    this.alive = true;
    this.setState({ loading: true, error: null });
    const { api } = this.context as AppContextValue;
    const { mode, date, board } = this.state;
    if (mode === "all") {
      api
        .getAllTime("points", board)
        .then((rows) => this.alive && this.setState({ rows, loading: false }))
        .catch(
          () => this.alive && this.setState({ loading: false, error: "Could not load the board." }),
        );
    } else {
      api
        .getGameLeaderboard(date, board)
        .then((r) => this.alive && this.setState({ top: r.top, me: r.me, loading: false }))
        .catch(
          () => this.alive && this.setState({ loading: false, error: "Could not load the board." }),
        );
    }
  }

  private setMode = (mode: Mode): void => {
    if (mode === this.state.mode) return;
    this.setState({ mode }, () => this.load());
  };

  private setBoard = (board: Board): void => {
    if (board === this.state.board) return;
    this.setState({ board }, () => this.load());
  };

  private pickDate = (event: Event): void => {
    const value = (event.target as HTMLInputElement).value;
    if (value) this.setState({ mode: "day", date: value }, () => this.load());
  };

  private peek = async (username: string): Promise<void> => {
    this.setState({ peeking: true, confirming: null });
    const { api } = this.context as AppContextValue;
    try {
      const result = await api.peek(this.state.date, username);
      if (!this.alive) return;
      this.setState({
        peeking: false,
        peeked: { username: result.username, score: result.score, words: result.words },
      });
    } catch {
      this.setState({ peeking: false, error: "Could not peek at those words." });
    }
  };

  render() {
    const { mode, date, board, loading, error, top, me, rows, confirming, peeked, peeking } =
      this.state;
    const today = gameDateString();

    return (
      <div class="mboard">
        <div class="mboard__head">
          <div class="mboard__controls">
            <input
              type="date"
              class="datepicker"
              min={MIN_DATE}
              max={today}
              value={date}
              aria-label="Pick a date"
              onChange={this.pickDate}
            />
            <button
              type="button"
              class={mode === "all" ? "mboard__all mboard__all--active" : "mboard__all"}
              aria-pressed={mode === "all"}
              onClick={() => this.setMode(mode === "all" ? "day" : "all")}
            >
              All time
            </button>
            {mode === "day" && (
              <button
                type="button"
                class="btn btn--primary mboard__play"
                onClick={() => route(`/play/${date}`)}
              >
                Play
              </button>
            )}
          </div>

          <div class="tabs">
            <button
              type="button"
              class={board === "hares" ? "tabs__tab tabs__tab--active" : "tabs__tab"}
              onClick={() => this.setBoard("hares")}
            >
              Hares
            </button>
            <button
              type="button"
              class={board === "tortoises" ? "tabs__tab tabs__tab--active" : "tabs__tab"}
              onClick={() => this.setBoard("tortoises")}
            >
              Tortoises
            </button>
          </div>
        </div>

        {loading && <p class="muted">Loading…</p>}
        {error && <p class="error">{error}</p>}

        {!loading && mode === "day" && top.length === 0 && !me && (
          <p class="muted">
            {board === "hares" ? "No timed scores for this day yet." : "No scores for this day yet."}
          </p>
        )}
        {!loading && mode === "all" && rows.length === 0 && <p class="muted">No scores yet.</p>}

        {mode === "day" && (top.length > 0 || me) && (
          <table class="board">
            <thead>
              <tr>
                <th>#</th>
                <th>Player</th>
                <th class="board__num">{board === "hares" ? "Hare" : "Total"}</th>
                <th class="board__badge">☀</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {top.map((row) => this.dayRow(row, false))}
              {me && this.dayRow(me, true)}
            </tbody>
          </table>
        )}

        {mode === "all" && rows.length > 0 && (
          <table class="board">
            <thead>
              <tr>
                <th>#</th>
                <th>Player</th>
                <th class="board__num">{board === "hares" ? "Hare" : "Points"}</th>
                <th class="board__num">Games</th>
                <th class="board__num">Avg</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.username}>
                  <td>{row.rank}</td>
                  <td>{row.username}</td>
                  <td class="board__num">{row.total}</td>
                  <td class="board__num">{row.games}</td>
                  <td class="board__num">{row.avg}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {confirming && (
          <Modal
            title={`Peek at ${confirming}'s words?`}
            onClose={() => this.setState({ confirming: null })}
          >
            <p>
              You'll see every word {confirming} found. Once this is enabled you can
              <strong> never play this game again</strong>.
            </p>
            <div class="modal__actions">
              <button
                type="button"
                class="btn btn--ghost"
                onClick={() => this.setState({ confirming: null })}
              >
                Cancel
              </button>
              <button
                type="button"
                class="btn btn--danger"
                disabled={peeking}
                onClick={() => this.peek(confirming)}
              >
                {peeking ? "Peeking…" : "Peek"}
              </button>
            </div>
          </Modal>
        )}

        {peeked && (
          <Modal
            title={`${peeked.username} — ${peeked.score} points`}
            onClose={() => this.setState({ peeked: null })}
          >
            {peeked.words.length === 0 ? (
              <p class="muted">No words.</p>
            ) : (
              <div class="peek-words">
                {peeked.words.map((word) => (
                  <span class="chip" key={word}>
                    {word}
                  </span>
                ))}
              </div>
            )}
          </Modal>
        )}
      </div>
    );
  }

  private dayRow(row: LeaderboardRow, mine: boolean) {
    return (
      <tr class={mine ? "board__me" : undefined} key={`${row.username}-${mine ? "me" : "top"}`}>
        <td>{row.rank}</td>
        <td>
          {row.crown && (
            <span class="crown" title="Found every word" aria-label="Found every word">
              👑
            </span>
          )}
          {row.username}
        </td>
        <td class="board__num">{row.score}</td>
        <td class="board__badge">
          <span class={row.badges.sun ? "badge-cell" : "badge-cell badge-cell--off"}>
            <BadgeIcon kind="sun" />
          </span>
        </td>
        <td class="board__num">
          <button
            type="button"
            class="btn btn--tiny"
            onClick={() => this.setState({ confirming: row.username })}
          >
            peek
          </button>
        </td>
      </tr>
    );
  }
}

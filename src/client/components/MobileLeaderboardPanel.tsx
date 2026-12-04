import { Component } from "preact";
import { route } from "preact-router";
import { AppContext, type AppContextValue } from "../context";
import { gameDateString } from "../time";
import { MIN_WORD_LENGTH } from "../../shared/engine";
import type { AllTimeRow, AnswerCount, Board, LeaderboardRow } from "../../shared/types";
import { BadgeIcon } from "./BadgeIcons";
import { Icon } from "./icons";
import { Modal } from "./Modal";
import { WordStats } from "./WordStats";

/** Earliest game date (mirrors the server's MIN_GAME_DATE). */
const MIN_DATE = "2026-01-01";

type Mode = "day" | "all";

interface Props {
  /** Today's game id, used as the initial date. */
  gameId: string;
  /** Called when peeking a player's words locks the current game for the viewer. */
  onLocked?: () => void;
}

/** Another player's run, being peeked at. `words` is null until revealed. */
interface Peeked {
  username: string;
  score: number;
  counts: AnswerCount[];
  totals: AnswerCount[];
  words: string[] | null;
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
  peeked: Peeked | null;
  peekLoading: boolean;
  confirming: boolean;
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
    peeked: null,
    peekLoading: false,
    confirming: false,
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

  /**
   * Open a peek at a player: first the progress bars only (no lock). Their words
   * are revealed — and the game locked — by an explicit button inside the panel.
   */
  private openPeek = async (username: string): Promise<void> => {
    this.setState({ peekLoading: true, error: null });
    const { api } = this.context as AppContextValue;
    try {
      const result = await api.peek(this.state.date, username, false);
      if (!this.alive) return;
      this.setState({
        peekLoading: false,
        peeked: {
          username: result.username,
          score: result.score,
          counts: result.counts,
          totals: result.totals,
          words: null,
        },
      });
    } catch {
      if (!this.alive) return;
      this.setState({ peekLoading: false, error: "Could not peek at those words." });
    }
  };

  /** Reveal the peeked player's words (this locks the game for the viewer). */
  private revealPeekWords = async (): Promise<void> => {
    const { peeked } = this.state;
    if (!peeked) return;
    this.setState({ peekLoading: true, confirming: false });
    const { api } = this.context as AppContextValue;
    try {
      const result = await api.peek(this.state.date, peeked.username, true);
      if (!this.alive) return;
      // Revealing the words locks this game for the viewer; tell the game screen
      // so it stops accepting words it can no longer save.
      if (result.locked) this.props.onLocked?.();
      this.setState({
        peekLoading: false,
        peeked: {
          ...peeked,
          words: result.words,
          counts: result.counts,
          totals: result.totals,
        },
      });
    } catch {
      if (!this.alive) return;
      this.setState({ peekLoading: false, error: "Could not peek at those words." });
    }
  };

  private closePeek = (): void => this.setState({ peeked: null });

  /** A peeked player: progress bars, then a button to reveal their words. */
  private renderPeek() {
    const { peeked, peekLoading, confirming } = this.state;
    if (!peeked) return null;
    const hidden = peeked.words === null;

    return (
      <div class="mboard mboard--peek">
        <div class="mboard__peekhead">
          <button
            type="button"
            class="iconbtn"
            aria-label="Back to leaderboard"
            title="Back to leaderboard"
            onClick={this.closePeek}
          >
            <Icon name="back" size={16} />
          </button>
          <span class="mboard__peekname">
            <strong>{peeked.username}</strong>
            <span class="muted"> · {peeked.score} points</span>
          </span>
        </div>

        <WordStats
          foundCounts={peeked.counts}
          counts={peeked.totals}
          words={peeked.words ?? []}
          minLength={MIN_WORD_LENGTH}
          wordsHidden={hidden}
          hiddenHint={
            hidden
              ? `How many words ${peeked.username} found at each length. Their words are hidden until you peek.`
              : undefined
          }
          reveal={
            hidden
              ? {
                  label: `Peek at ${peeked.username}'s words`,
                  busy: peekLoading,
                  onClick: () => this.setState({ confirming: true }),
                }
              : null
          }
        />

        {confirming && (
          <Modal
            title={`Peek at ${peeked.username}'s words?`}
            onClose={() => this.setState({ confirming: false })}
          >
            <p>
              You'll see every word {peeked.username} found. Once this is enabled you can{" "}
              <strong>never play this game again</strong>.
            </p>
            <div class="modal__actions">
              <button
                type="button"
                class="btn btn--ghost"
                onClick={() => this.setState({ confirming: false })}
              >
                Cancel
              </button>
              <button
                type="button"
                class="btn btn--danger"
                disabled={peekLoading}
                onClick={this.revealPeekWords}
              >
                {peekLoading ? "Peeking…" : "Peek"}
              </button>
            </div>
          </Modal>
        )}
      </div>
    );
  }

  render() {
    if (this.state.peeked) return this.renderPeek();

    const { mode, date, board, loading, error, top, me, rows } = this.state;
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
            class="iconbtn iconbtn--peek"
            title={`Peek at ${row.username}'s words`}
            aria-label={`Peek at ${row.username}'s words`}
            onClick={() => void this.openPeek(row.username)}
          >
            <Icon name="eye" size={16} />
          </button>
        </td>
      </tr>
    );
  }
}

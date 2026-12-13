import { Component } from "preact";
import type { Board, LeaderboardRow } from "../../shared/types";
import { cx } from "../cx";
import { BadgeIcon } from "./BadgeIcons";
import { Icon } from "./icons";

interface Props {
  board: Board;
  top: LeaderboardRow[];
  me: LeaderboardRow | null;
  /** Called with a username when its peek button is pressed. */
  onPeek: (username: string) => void;
  /** Peek control: a small text button (default) or an eye icon. */
  peekStyle?: "text" | "icon";
}

/**
 * The day leaderboard table: rank, player (with crown), score, ☀ badge and a
 * peek button. Shared by the archive page and the drawer's leaderboard panel.
 */
export class LeaderboardTable extends Component<Props> {
  private row(row: LeaderboardRow, mine: boolean) {
    const { onPeek, peekStyle = "text" } = this.props;
    return (
      <tr class={cx(mine && "board__me")} key={`${row.username}-${mine ? "me" : "top"}`}>
        <td>{row.rank}</td>
        <td>
          {row.crown && (
            <span class="crown" title="Found every word" aria-label="Found every word">
              👑
            </span>
          )}
          {row.username}
          {row.revealed && (
            <span
              class="board__done"
              title="Peeked their words or revealed the answers — game finished"
              aria-label="Game finished"
            >
              ✓
            </span>
          )}
        </td>
        <td class="board__num">{row.score}</td>
        <td class="board__badge">
          <span class={cx("badge-cell", !row.badges.sun && "badge-cell--off")}>
            <BadgeIcon kind="sun" />
          </span>
        </td>
        <td class="board__num">
          {peekStyle === "icon" ? (
            <button
              type="button"
              class="iconbtn iconbtn--peek"
              title={`Peek at ${row.username}'s words`}
              aria-label={`Peek at ${row.username}'s words`}
              onClick={() => onPeek(row.username)}
            >
              <Icon name="eye" size={16} />
            </button>
          ) : (
            <button type="button" class="btn btn--tiny" onClick={() => onPeek(row.username)}>
              peek
            </button>
          )}
        </td>
      </tr>
    );
  }

  render() {
    const { board, top, me } = this.props;
    return (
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
          {top.map((row) => this.row(row, false))}
          {me && this.row(me, true)}
        </tbody>
      </table>
    );
  }
}

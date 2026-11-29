import { Component } from "preact";
import type { AnswerCount } from "../../shared/types";
import type { FoundWord } from "./FoundWords";
import { Icon } from "./icons";
import { MobileLeaderboardPanel } from "./MobileLeaderboardPanel";
import { HelpContent } from "./HelpContent";
import { OpponentsScreen } from "../screens/OpponentsScreen";

type Panel = "stats" | "leaderboard" | "opponents" | "help";

interface Props {
  open: boolean;
  onToggle: (open: boolean) => void;
  /** Today's game id, used as the leaderboard's initial date. */
  gameId: string;
  words: FoundWord[];
  counts: AnswerCount[];
  maxLength: number;
  minLength: number;
  /** Shown as the magic-wand "reveal answers" button when set. */
  onCheat?: () => void;
}

interface State {
  panel: Panel;
}

/**
 * Bottom drawer. Collapsed it's a thin bar with a triangle; expanded it fills
 * the screen with a toolbar (Game stats / Leaderboard / Opponents) and the
 * selected panel.
 */
export class MobileDrawer extends Component<Props, State> {
  state: State = { panel: "stats" };

  private startY: number | null = null;

  private onTouchStart = (event: TouchEvent): void => {
    this.startY = event.touches[0]?.clientY ?? null;
  };

  private onTouchEnd = (event: TouchEvent): void => {
    if (this.startY == null) return;
    const endY = event.changedTouches[0]?.clientY ?? this.startY;
    const dy = endY - this.startY;
    this.startY = null;
    if (dy < -24) this.props.onToggle(true);
    else if (dy > 24) this.props.onToggle(false);
  };

  render() {
    const { open, onToggle, gameId } = this.props;
    const { panel } = this.state;
    return (
      <div class={open ? "drawer drawer--open" : "drawer"}>
        <div class="drawer__panel" aria-hidden={!open}>
          <div class="drawer__tabs" role="tablist">
            {this.tab("stats", "Game stats")}
            {this.tab("leaderboard", "Leaderboard")}
            {this.tab("opponents", "Opponents")}
            {this.tab("help", "Help")}
          </div>
          <div class="drawer__body">
            {panel === "stats" && this.renderStats()}
            {panel === "leaderboard" && <MobileLeaderboardPanel gameId={gameId} />}
            {panel === "opponents" && <OpponentsScreen embedded />}
            {panel === "help" && <HelpContent />}
          </div>
        </div>
        <button
          type="button"
          class="drawer__handle"
          aria-label={open ? "Collapse" : "Expand"}
          aria-expanded={open}
          onClick={() => onToggle(!open)}
          onTouchStart={this.onTouchStart}
          onTouchEnd={this.onTouchEnd}
        >
          <span class="drawer__triangle" />
        </button>
      </div>
    );
  }

  private tab(panel: Panel, label: string) {
    const active = this.state.panel === panel;
    return (
      <button
        type="button"
        role="tab"
        aria-selected={active}
        class={active ? "drawer__tab drawer__tab--active" : "drawer__tab"}
        onClick={() => this.setState({ panel })}
      >
        {label}
      </button>
    );
  }

  /** Progress bars per length + the words found so far. */
  private renderStats() {
    const { words, counts, maxLength, minLength } = this.props;

    const totals = new Map<number, number>();
    for (const entry of counts) totals.set(entry.length, entry.count);
    const found = new Map<number, number>();
    for (const entry of words) {
      found.set(entry.word.length, (found.get(entry.word.length) ?? 0) + 1);
    }
    const highest = Math.max(
      maxLength,
      ...counts.map((c) => c.length),
      ...words.map((w) => w.word.length),
    );
    const lengths: number[] = [];
    for (let n = minLength; n <= highest; n++) lengths.push(n);

    return (
      <>
        {this.props.onCheat && (
          <div class="drawer__statsbar">
            <button
              type="button"
              class="iconbtn iconbtn--cheat"
              title="Reveal all the answers"
              aria-label="Reveal all the answers"
              onClick={this.props.onCheat}
            >
              <Icon name="wand" size={18} />
            </button>
          </div>
        )}

        <div class="drawer__bars">
          {lengths.map((length) => {
            const have = found.get(length) ?? 0;
            const total = totals.get(length);
            const pct = total ? Math.round((have / total) * 100) : 0;
            return (
              <div class="found__lane" key={length}>
                <span class="found__lane-len">{length}</span>
                <span class="found__lane-bar">
                  <span class="found__lane-fill" style={{ width: `${pct}%` }} />
                </span>
                {total !== undefined && (
                  <span class="found__lane-count" title={`${have} of ${total} found`}>
                    {have}/{total}
                  </span>
                )}
              </div>
            );
          })}
        </div>

        {words.length === 0 ? (
          <p class="muted">No words yet.</p>
        ) : (
          <div class="drawer__words">
            {words.map((entry) => (
              <span class="found__word" key={entry.word}>
                {entry.word}
              </span>
            ))}
          </div>
        )}
      </>
    );
  }
}

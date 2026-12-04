import { Component } from "preact";
import { countWordsByLength } from "../../shared/engine";
import type { AnswerCount } from "../../shared/types";
import type { FoundWord } from "./FoundWords";
import { Icon } from "./icons";
import { WordStats } from "./WordStats";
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
  /** Words the player missed, once the answers have been revealed. */
  missing?: string[];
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
    const { words, counts, maxLength, minLength, missing, onCheat } = this.props;

    return (
      <>
        {onCheat && (
          <div class="drawer__statsbar">
            <button
              type="button"
              class="iconbtn iconbtn--cheat"
              title="Reveal all the answers"
              aria-label="Reveal all the answers"
              onClick={onCheat}
            >
              <Icon name="wand" size={18} />
            </button>
          </div>
        )}

        <WordStats
          foundCounts={countWordsByLength(words.map((entry) => entry.word))}
          counts={counts}
          words={words.map((entry) => entry.word)}
          missing={missing}
          minLength={minLength}
          maxLength={maxLength}
          marksOf={(word) => words.find((entry) => entry.word === word)?.marks ?? []}
        />
      </>
    );
  }
}

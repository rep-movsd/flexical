import { Component } from "preact";
import type { AnswerCount, BadgeKind } from "../../shared/types";
import { Icon, type IconName } from "./icons";
import { SoundSettings } from "./SoundSettings";
import { HelpContent } from "./HelpContent";

export interface FoundWord {
  word: string;
  points: number;
  /** Badge marks earned by this specific word. */
  marks: BadgeKind[];
}

export type FoundView = "words" | "stats" | "help" | "settings";

interface Props {
  words: FoundWord[];
  /** Running total of points for the words found so far. */
  score: number;
  /** Highest word length to show a lane for (at least the longer seed). */
  maxLength: number;
  /** Lowest word length that scores. */
  minLength: number;
  /** Precomputed number of possible answers per length. */
  counts: AnswerCount[];
  /** Which body to show (controlled by the parent). */
  view: FoundView;
  onView: (view: FoundView) => void;
  /** When set, shows the reveal-answers (magic wand) button. */
  onCheat?: () => void;
}

/**
 * Found-words panel. The header shows total points and progress ("Found M/N",
 * N = every possible answer). Four icon buttons switch the body between a
 * wrapping word list, per-length progress bars, the game explanation, and
 * settings.
 */
export class FoundWords extends Component<Props> {
  /** The scrolling word log, so we can keep the newest chip in view. */
  private logEl: HTMLDivElement | null = null;

  componentDidMount(): void {
    this.scrollLogToBottom();
  }

  componentDidUpdate(prev: Props): void {
    if (prev.words !== this.props.words || prev.view !== this.props.view) {
      this.scrollLogToBottom();
    }
  }

  /** Keep the newest chip visible when the log overflows. */
  private scrollLogToBottom(): void {
    const el = this.logEl;
    if (el) el.scrollTop = el.scrollHeight;
  }

  private setLogRef = (el: HTMLDivElement | null): void => {
    this.logEl = el;
  };

  /** Total possible answers across every length. */
  private total(): number {
    return this.props.counts.reduce((sum, entry) => sum + entry.count, 0);
  }

  private viewButton(view: FoundView, title: string, icon: IconName) {
    const active = this.props.view === view;
    return (
      <button
        type="button"
        class={active ? "iconbtn iconbtn--active" : "iconbtn"}
        aria-pressed={active}
        title={title}
        onClick={() => this.props.onView(view)}
      >
        <Icon name={icon} size={18} />
      </button>
    );
  }

  render() {
    const { words, score, view } = this.props;

    return (
      <section class="panel found">
        <div class="found__head">
          <p class="found__stats">
            <strong class="found__points">{score}</strong> points
            <span class="muted">
              {" "}
              · Found {words.length}/{this.total()}
            </span>
          </p>
          <div class="found__actions">
            <div class="found__views" role="group" aria-label="Found words view">
              {this.viewButton("words", "Words found, in order", "words")}
              {this.viewButton("stats", "Remaining by word length", "stats")}
              {this.viewButton("help", "How to play", "help")}
              {this.viewButton("settings", "Settings", "settings")}
            </div>
            {this.props.onCheat && (
              <button
                type="button"
                class="iconbtn iconbtn--cheat"
                title="Reveal all the answers"
                aria-label="Reveal all the answers"
                onClick={this.props.onCheat}
              >
                <Icon name="wand" size={18} />
              </button>
            )}
          </div>
        </div>

        {view === "words"
          ? this.renderWords()
          : view === "stats"
            ? this.renderStats()
            : view === "help"
              ? this.renderHelp()
              : this.renderSettings()}
      </section>
    );
  }

  /** View A: every word found, in the order it was typed, as chips. */
  private renderWords() {
    const { words } = this.props;
    if (words.length === 0) {
      return <p class="muted">No words yet.</p>;
    }
    return (
      <div class="found__log" ref={this.setLogRef}>
        {words.map((entry) => (
          <span class="found__word" key={entry.word}>
            {entry.word}
          </span>
        ))}
      </div>
    );
  }

  /** View B: one progress bar per word length (found / total). */
  private renderStats() {
    const { words, maxLength, minLength, counts } = this.props;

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
      <div class="found__lanes">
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
    );
  }

  /** View C: how to play. */
  private renderHelp() {
    return <HelpContent />;
  }

  /** View D: settings. */
  private renderSettings() {
    return <SoundSettings />;
  }
}

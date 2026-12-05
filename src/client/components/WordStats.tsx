import { Component } from "preact";
import type { AnswerCount, BadgeKind } from "../../shared/types";
import { buzz } from "../haptics";
import { cx } from "../cx";
import { BadgeIcon } from "./BadgeIcons";
import { DefinitionModal } from "./DefinitionModal";
import { Icon } from "./icons";

/** How the word list is ordered. */
export type WordSort = "order" | "length";

interface Props {
  /** Per-length counts of the words already found (drives the bars). */
  foundCounts: AnswerCount[];
  /** Per-length totals of every possible answer. */
  counts: AnswerCount[];
  /** The words to list. */
  words: string[];
  /**
   * Words the player missed (reveal mode). Listed after the found words, in a
   * different colour.
   */
  missing?: string[];
  minLength: number;
  /** Highest length to show a lane for; defaults to the tallest bar. */
  maxLength?: number;
  /** Badge marks for a word (only meaningful for the player's own list). */
  marksOf?: (word: string) => BadgeKind[];
  /** Leaderboard peek: a button that reveals the words (and locks the game). */
  reveal?: { label: string; busy: boolean; onClick: () => void } | null;
  /** While true the word list is hidden behind the `reveal` button. */
  wordsHidden?: boolean;
  /** Hint shown while the words are hidden. */
  hiddenHint?: string;
}

interface State {
  /** Selected length filter (null = all lengths). */
  filter: number | null;
  sort: WordSort;
  /** The word whose definition popup is open, if any. */
  definition: string | null;
}

/**
 * The "Game stats" body: a progress bar per word length plus the words found.
 * Tapping a bar filters the list to that length; a button toggles the sort
 * between typing order and length-then-alphabetical. Tapping a word looks it up
 * in the dictionary. The same component backs the leaderboard peek (with the
 * word list hidden behind a reveal button).
 */
export class WordStats extends Component<Props, State> {
  state: State = { filter: null, sort: "order", definition: null };

  private toggleFilter = (length: number): void => {
    this.setState((prev) => ({ filter: prev.filter === length ? null : length }));
  };

  private toggleSort = (): void => {
    this.setState((prev) => ({ sort: prev.sort === "order" ? "length" : "order" }));
  };

  /** Look a word up and open the definition popup. */
  private define = (word: string): void => {
    // Ignore a repeat tap on the word already shown.
    if (this.state.definition === word) return;
    buzz();
    this.setState({ definition: word });
  };

  private closeDefinition = (): void => this.setState({ definition: null });

  render() {
    const { counts, foundCounts, minLength, maxLength = 0 } = this.props;
    const { filter } = this.state;

    const totals = new Map<number, number>();
    for (const entry of counts) totals.set(entry.length, entry.count);
    const found = new Map<number, number>();
    for (const entry of foundCounts) found.set(entry.length, entry.count);

    const highest = Math.max(maxLength, ...counts.map((c) => c.length), ...foundCounts.map((c) => c.length));
    const lengths: number[] = [];
    for (let n = minLength; n <= highest; n++) lengths.push(n);

    return (
      <>
        <div class="wordstats__bars">
          {lengths.map((length) => {
            const have = found.get(length) ?? 0;
            const total = totals.get(length);
            const pct = total ? Math.round((have / total) * 100) : 0;
            const active = filter === length;
            return (
              <button
                type="button"
                key={length}
                class={cx("found__lane", active && "found__lane--active")}
                aria-pressed={active}
                title={`${have} of ${total ?? "?"} found — tap to show only ${length}-letter words`}
                onClick={() => this.toggleFilter(length)}
              >
                <span class="found__lane-len">{length}</span>
                <span class="found__lane-bar">
                  <span class="found__lane-fill" style={{ width: `${pct}%` }} />
                </span>
                {total !== undefined && <span class="found__lane-count">{have}/{total}</span>}
              </button>
            );
          })}
        </div>

        {this.props.wordsHidden ? this.renderHidden() : this.renderWords()}
      </>
    );
  }

  /** The reveal button shown in place of the list for a leaderboard peek. */
  private renderHidden() {
    const reveal = this.props.reveal;
    return (
      <div class="wordstats__peek">
        {this.props.hiddenHint && <p class="muted">{this.props.hiddenHint}</p>}
        {reveal && (
          <button
            type="button"
            class="btn btn--primary wordstats__peekbtn"
            disabled={reveal.busy}
            onClick={reveal.onClick}
          >
            <Icon name="eye" size={16} /> {reveal.busy ? "Loading…" : reveal.label}
          </button>
        )}
      </div>
    );
  }

  private renderWords() {
    const { words, missing, marksOf } = this.props;
    const { filter, sort } = this.state;

    const pass = (word: string): boolean => filter == null || word.length === filter;
    const order = (list: string[]): string[] =>
      sort === "length"
        ? [...list].sort((a, b) => a.length - b.length || a.localeCompare(b))
        : list;

    // The missed words are merged into the list like any other word — they sort
    // alongside the found ones and are told apart only by their colour.
    const foundSet = new Set(words);
    const shown = order([...words, ...(missing ?? [])].filter(pass));
    const foundCount = words.filter(pass).length;
    const missedCount = (missing ?? []).filter(pass).length;

    if (shown.length === 0) {
      return (
        <p class="muted">
          {filter != null
            ? `No ${filter}-letter words${missing ? "" : " yet"}.`
            : missing
              ? "You found every word — nothing missed!"
              : "No words yet."}
        </p>
      );
    }

    const chip = (word: string) => (
      <button
        type="button"
        class={
          foundSet.has(word)
            ? "found__word"
            : "found__word found__word--missing"
        }
        key={word}
        title="Tap for the definition"
        onClick={() => void this.define(word)}
      >
        {word}
        {marksOf?.(word).map((kind) => (
          <BadgeIcon kind={kind} key={kind} />
        ))}
      </button>
    );

    return (
      <>
        <div class="wordstats__bar">
          <span class="muted">
            {filter != null ? `${filter}-letter words` : "All words"}
            {this.props.missing ? ` · ${foundCount} found, ${missedCount} missed` : ""}
          </span>
          <button
            type="button"
            class="wordstats__sort"
            aria-label="Toggle sort order"
            title="Sort by length, then alphabetically"
            onClick={this.toggleSort}
          >
            <Icon name="sort" size={13} />
            {sort === "length" ? "By length" : "Typing order"}
          </button>
        </div>

        <div class="wordstats__list">{shown.map((word) => chip(word))}</div>

        {this.state.definition && (
          <DefinitionModal word={this.state.definition} onClose={this.closeDefinition} />
        )}
      </>
    );
  }
}

import { Component } from "preact";
import { AppContext, type AppContextValue } from "../context";
import { loadDictionary } from "../dictionary";
import { gameDateString } from "../time";
import { click, beep } from "../sound";
import { MIN_WORD_LENGTH, pointsForLength } from "../../shared/engine/scoring";
import { isBuildable, toLetterSet } from "../../shared/engine/letters";
import type { BadgeKind, BadgeWords, GameView } from "../../shared/types";
import { Letters } from "../components/Letters";
import { WordEntry } from "../components/WordEntry";
import { FoundWords, type FoundWord, type FoundView } from "../components/FoundWords";
import { Icon } from "../components/icons";
import { Timer } from "../components/Timer";
import { HareOverlay } from "../components/HareOverlay";
import { Modal } from "../components/Modal";
import { MobileDrawer } from "../components/MobileDrawer";

/** The timed attempt lasts three minutes. */
const HARE_MS = 3 * 60 * 1000;

/** The locally-persisted timer state for one game. */
interface HareState {
  /** When the clock started (ms epoch). 0 = not started yet. */
  startedAt: number;
  /** Words found when the timed window ended (the hare boundary). */
  hareCount: number;
  done: boolean;
}

/** ok = accepted, warn = already found, err = invalid. */
type MsgTone = "ok" | "warn" | "err";

/** A submission result: a colored word on mobile, a flash sentence on desktop. */
interface Message {
  /** Sentence for the desktop flash. */
  text: string;
  /** The submitted word (uppercase); empty for non-word messages. */
  word: string;
  tone: MsgTone;
  /** Points awarded, when the word was accepted. */
  points?: number;
}

function hareKey(gameId: string): string {
  return `flexical:hare:${gameId}`;
}

function readHare(gameId: string): HareState | null {
  try {
    const raw = localStorage.getItem(hareKey(gameId));
    return raw ? (JSON.parse(raw) as HareState) : null;
  } catch {
    return null;
  }
}

function writeHare(gameId: string, state: HareState): void {
  try {
    localStorage.setItem(hareKey(gameId), JSON.stringify(state));
  } catch {
    // ignore (private mode, quota, …)
  }
}

interface Props {
  /** Route param for /play/:date; absent on "/" (today's game). */
  date?: string;
}

interface State {
  loading: boolean;
  error: string | null;
  game: GameView | null;
  dict: Set<string> | null;
  /** Current display order of the letter keys (shufflable). */
  order: string[];
  found: FoundWord[];
  /** Which found-words body is shown. */
  view: FoundView;
  draft: string;
  message: Message | null;
  /** Revealing another player's words locks the game permanently. */
  locked: boolean;
  badgeWords: BadgeWords;
  /** Timed-attempt state (null = not attempted / past game). */
  hare: HareState | null;
  /** Show the "time's up" modal. */
  hareDone: boolean;
  /** Clock for the countdown. */
  now: number;
  /** Reveal-answers ("cheat") dialog state. */
  cheatConfirming: boolean;
  cheating: boolean;
  /** The words the player missed, once revealed (null = dialog closed). */
  cheatWords: string[] | null;
  /** Mobile: the bottom drawer is expanded. */
  drawerOpen: boolean;
}

const EMPTY_BADGE_WORDS: BadgeWords = { sun: null, star: null };

const EMPTY: State = {
  loading: true,
  error: null,
  game: null,
  dict: null,
  order: [],
  found: [],
  view: "words",
  draft: "",
  message: null,
  locked: false,
  badgeWords: EMPTY_BADGE_WORDS,
  hare: null,
  hareDone: false,
  now: 0,
  cheatConfirming: false,
  cheating: false,
  cheatWords: null,
  drawerOpen: false,
};

/** Badge marks for one word, given what we know about the seed. */
function marksFor(
  word: string,
  badgeWords: BadgeWords | undefined,
  shortestSeedLength: number,
): BadgeKind[] {
  const bw = badgeWords ?? EMPTY_BADGE_WORDS;
  const marks: BadgeKind[] = [];
  if (word === bw.sun) marks.push("sun");
  if (word !== bw.sun && word.length >= shortestSeedLength) marks.push("star");
  return marks;
}

/**
 * Play screen. Today's game has a one-shot 3-minute timed attempt (the "hare"
 * score, tracked locally from the real elapsed time since you pressed Start —
 * there is no pause). Until then the letters are hidden. After the timer — or
 * on any past game — you keep playing untimed (the "tortoise" total).
 */
export class GameScreen extends Component<Props, State> {
  static contextType = AppContext;

  state: State = { ...EMPTY };

  private alive = true;
  private saveTimer?: ReturnType<typeof setTimeout>;
  private ticker?: ReturnType<typeof setInterval>;
  /** Focus the word input once the attempt starts (see componentDidUpdate). */
  private focusAfterStart = false;

  componentDidMount(): void {
    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("visibilitychange", this.onHide);
    window.addEventListener("pagehide", this.onHide);
    this.ticker = setInterval(this.onTick, 500);
    this.load(this.props.date);
  }

  componentWillReceiveProps(next: Props): void {
    if (next.date !== this.props.date) this.load(next.date);
  }

  componentDidUpdate(): void {
    // After the attempt starts, put the caret in the word input so typing works
    // immediately without clicking. Skipped on touch devices so the on-screen
    // keyboard doesn't cover the tiles.
    if (this.focusAfterStart) {
      const el = document.querySelector<HTMLInputElement>(".entry__input");
      if (el && !el.disabled) {
        if (navigator.maxTouchPoints === 0) el.focus();
        this.focusAfterStart = false;
      }
    }
  }

  componentWillUnmount(): void {
    this.alive = false;
    window.removeEventListener("keydown", this.onKeyDown);
    window.removeEventListener("visibilitychange", this.onHide);
    window.removeEventListener("pagehide", this.onHide);
    if (this.saveTimer) clearTimeout(this.saveTimer);
    if (this.ticker) clearInterval(this.ticker);
  }

  /** Best-effort flush when the page is being hidden or closed. */
  private onHide = (): void => {
    void this.flush();
  };

  /** Advance the countdown / end the timed attempt when it elapses. */
  private onTick = (): void => {
    const { hare } = this.state;
    if (!hare || hare.done || hare.startedAt === 0) return;
    const now = Date.now();
    if (now - hare.startedAt >= HARE_MS) this.endHare();
    else this.setState({ now });
  };

  /** Type anywhere: letters build the word without focusing the input. */
  private onKeyDown = (event: KeyboardEvent): void => {
    if (this.state.locked || this.state.hareDone) return;
    if (event.ctrlKey || event.metaKey || event.altKey) return;

    // Before today's attempt starts, any key begins the game.
    if (this.needsStart()) {
      event.preventDefault();
      this.beginGame();
      return;
    }

    // Spacebar shuffles the letter keys (works even while the input is focused).
    if (event.key === " ") {
      event.preventDefault();
      const focused = document.activeElement as HTMLElement | null;
      if (focused && focused.tagName === "BUTTON") focused.blur();
      this.shuffle();
      return;
    }

    if (event.key === "Escape") {
      event.preventDefault();
      this.setState({ draft: "", message: null });
      return;
    }

    const el = document.activeElement as HTMLElement | null;
    const inField =
      !!el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.isContentEditable);
    if (inField) return; // the input handles its own typing

    if (/^[a-zA-Z]$/.test(event.key)) {
      event.preventDefault();
      const letter = event.key.toUpperCase();
      if (!this.allowed().has(letter)) {
        beep();
        return;
      }
      this.ensureTimerStarted();
      click(this.state.draft.length);
      this.setState((prev) => ({ draft: prev.draft + letter, message: null }));
    } else if (event.key === "Backspace") {
      event.preventDefault();
      const next = this.state.draft.slice(0, -1);
      if (this.state.draft) click(next.length - 1);
      this.setState({ draft: next, message: null });
    } else if (event.key === "Enter") {
      event.preventDefault();
      this.tryWord();
    }
  };

  /** The set of letters this game permits (uppercase). */
  private allowed(): Set<string> {
    return new Set(this.state.game?.letters ?? []);
  }

  /** Reorder the letter keys into a fresh random permutation. */
  private shuffle = (): void => {
    const base = this.state.order.length ? this.state.order : this.state.game?.letters ?? [];
    if (base.length < 2) return;
    let next = base;
    do {
      next = this.shuffled(base);
    } while (next.join("") === base.join(""));
    this.setState({ order: next });
  };

  private shuffled(source: string[]): string[] {
    const a = [...source];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  private async load(date?: string): Promise<void> {
    this.alive = true;
    this.setState({ ...EMPTY });

    const { api } = this.context as AppContextValue;
    try {
      const [response, dict] = await Promise.all([
        date ? api.getGame(date) : api.getTodayGame(),
        loadDictionary(),
      ]);
      if (!this.alive) return;

      const game = response.game;
      const me = response.me;
      const badgeWords = me?.badgeWords ?? EMPTY_BADGE_WORDS;
      const found: FoundWord[] = (me?.words ?? []).map((word) => ({
        word,
        points: pointsForLength(word.length, game.k),
        marks: marksFor(word, badgeWords, game.shortestSeedLength),
      }));

      // Today's game carries the local timed attempt.
      const isToday = game.id === gameDateString();
      let hare: HareState | null = null;
      let hareDone = false;
      if (isToday) {
        const stored = readHare(game.id);
        if (stored) {
          if (!stored.done && stored.startedAt !== 0 && Date.now() - stored.startedAt >= HARE_MS) {
            // The window elapsed while the tab was away.
            hare = {
              ...stored,
              done: true,
              hareCount: Math.max(stored.hareCount, found.length),
            };
            writeHare(game.id, hare);
            hareDone = true;
          } else {
            hare = stored;
          }
        } else if (me?.harePlayed) {
          // Attempted in another browser; nothing local to resume.
          hare = { startedAt: 0, hareCount: me.hareCount, done: true };
        }
        // else: not attempted yet — the clock starts on the first letter.
      }

      this.setState({
        ...EMPTY,
        loading: false,
        game,
        dict,
        order: [...game.letters],
        found,
        // New / anonymous players land on the help tab.
        view: !me || me.gamesPlayed === 0 ? "help" : "words",
        locked: me?.locked ?? false,
        badgeWords,
        hare,
        hareDone,
        now: Date.now(),
      });
    } catch (error) {
      if (!this.alive) return;
      this.setState({
        ...EMPTY,
        loading: false,
        error: error instanceof Error ? error.message : "Could not load the game.",
      });
    }
  }

  // --- Timed attempt ---------------------------------------------------------

  /**
   * True before today's timed attempt has begun: the letters are hidden and a
   * Start button is shown, so an unsaved open can't be used to study the tiles.
   */
  private needsStart(): boolean {
    const { game, found, hare, hareDone, locked } = this.state;
    if (!game || game.id !== gameDateString()) return false;
    if (locked || hareDone) return false;
    if (found.length > 0) return false;
    if (hare && (hare.done || hare.startedAt !== 0)) return false;
    return true;
  }

  /** Arm the clock for today's game (the Start button, or a first letter). */
  private ensureTimerStarted = (): void => {
    const { game, hare } = this.state;
    if (!game || game.id !== gameDateString()) return;
    if (hare && (hare.done || hare.startedAt !== 0)) return;
    const now = Date.now();
    const next: HareState = { startedAt: now, hareCount: hare?.hareCount ?? 0, done: false };
    writeHare(game.id, next);
    this.setState({ hare: next, now });
  };

  /** "Start" button / first key: reveal the letters and begin the timer. */
  private beginGame = (): void => {
    this.focusAfterStart = true;
    this.ensureTimerStarted();
  };

  private endHare = (): void => {
    const { game, hare, found } = this.state;
    if (!game || !hare) return;
    const next: HareState = {
      ...hare,
      done: true,
      hareCount: Math.max(hare.hareCount, found.length),
    };
    writeHare(game.id, next);
    this.setState({ hare: next, hareDone: true });
    void this.flush();
  };

  private continueAfterHare = (): void => this.setState({ hareDone: false });

  // --- Reveal answers ("cheat") ----------------------------------------------

  private startCheat = (): void => {
    // Already locked: skip the warning and just show the answers again.
    if (this.state.locked) void this.cheat();
    else this.setState({ cheatConfirming: true });
  };

  private cancelCheat = (): void => this.setState({ cheatConfirming: false });

  /** Reveal every answer, show what was missed, and lock the game for good. */
  private cheat = async (): Promise<void> => {
    const { game, found } = this.state;
    if (!game) return;
    this.setState({ cheating: true });
    const { api } = this.context as AppContextValue;
    try {
      const result = await api.revealAnswers(game.id);
      if (!this.alive) return;
      const have = new Set(found.map((entry) => entry.word));
      const missed = result.answers.filter((word) => !have.has(word));
      this.setState({
        cheating: false,
        cheatConfirming: false,
        cheatWords: missed,
        draft: "",
        locked: this.state.locked || result.locked,
      });
    } catch {
      if (!this.alive) return;
      this.setState({
        cheating: false,
        cheatConfirming: false,
        message: { text: "Could not reveal the answers.", word: "", tone: "err" },
      });
    }
  };

  // --- Play ------------------------------------------------------------------

  private pick = (letter: string): void => {
    if (this.state.locked || this.state.hareDone) return;
    if (!this.allowed().has(letter)) {
      beep();
      return;
    }
    const el = document.activeElement as HTMLElement | null;
    if (el && el.tagName === "BUTTON") el.blur();
    this.ensureTimerStarted();
    click(this.state.draft.length);
    this.setState((prev) => ({ draft: prev.draft + letter, message: null }));
  };

  private tryWord = (): void => {
    const { draft, game, dict, found, locked, hareDone } = this.state;
    if (!game || !dict || locked || hareDone) return;
    const word = draft.trim().toLowerCase();
    if (!word) return;

    const shown = word.toUpperCase();
    const fail = (text: string, tone: "warn" | "err"): void => {
      beep();
      this.setState({ message: { text, word: shown, tone }, draft: "" });
    };

    if (word.length < MIN_WORD_LENGTH) return fail(`${shown} is too short`, "err");
    if (found.some((entry) => entry.word === word)) {
      return fail(`${shown} has already been found`, "warn");
    }
    if (!isBuildable(word, toLetterSet(game.letters))) {
      return fail(`${shown} uses letters that aren't allowed`, "err");
    }
    if (!dict.has(word)) return fail(`${shown} is not in the dictionary`, "err");

    const points = pointsForLength(word.length, game.k);
    const nextFound = [...found, { word, points, marks: [] }];
    // While the timed window runs, every word extends the hare boundary.
    const prevHare = this.state.hare;
    const hare =
      prevHare && !prevHare.done && prevHare.startedAt !== 0
        ? { ...prevHare, hareCount: nextFound.length }
        : prevHare;
    if (hare && hare !== prevHare) writeHare(game.id, hare);

    this.setState({
      found: nextFound,
      draft: "",
      message: { text: `${shown}  +${points}`, word: shown, tone: "ok", points },
      // Leave the help tab once the first word is found.
      view: this.state.view === "help" ? "words" : this.state.view,
      hare,
    });
    this.scheduleSave();
  };

  /** Debounce saves so a burst of words is one write, not many. */
  private scheduleSave = (): void => {
    if (this.saveTimer) clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(() => void this.flush(), 1000);
  };

  /** Persist the player's word set (anonymous: validate + badge marks only). */
  private async flush(): Promise<void> {
    if (this.saveTimer) {
      clearTimeout(this.saveTimer);
      this.saveTimer = undefined;
    }
    const { game, found, hare } = this.state;
    if (!game || found.length === 0) return; // never create an empty run

    const { api } = this.context as AppContextValue;
    try {
      const result = await api.saveWords(
        game.id,
        found.map((entry) => entry.word),
        hare ? hare.hareCount : undefined,
      );
      if (!this.alive) return;
      const badgeWords = result.badgeWords ?? EMPTY_BADGE_WORDS;
      this.setState((prev) => ({
        badgeWords,
        locked: result.locked,
        found: prev.found.map((entry) => ({
          ...entry,
          marks: marksFor(entry.word, badgeWords, game.shortestSeedLength),
        })),
      }));
    } catch {
      // Not fatal — local play continues and the next flush retries.
    }
  }

  private score(): number {
    return this.state.found.reduce((sum, entry) => sum + entry.points, 0);
  }

  private hareScore(): number {
    const { hare, found } = this.state;
    if (!hare) return 0;
    return found.slice(0, hare.hareCount).reduce((sum, entry) => sum + entry.points, 0);
  }

  private hareMsLeft(): number {
    const { hare, now } = this.state;
    if (!hare) return HARE_MS;
    if (hare.done) return 0;
    if (hare.startedAt === 0) return HARE_MS;
    // Real elapsed time since the clock started — no pause.
    return Math.max(0, HARE_MS - (now - hare.startedAt));
  }

  render() {
    const {
      loading,
      error,
      game,
      locked,
      draft,
      message,
      found,
      order,
      view,
      hare,
      hareDone,
    } = this.state;

    if (loading) {
      return (
        <div class="page">
          <p class="muted">Loading…</p>
        </div>
      );
    }
    if (error || !game) {
      return (
        <div class="page">
          <p class="error">{error ?? "Game unavailable."}</p>
        </div>
      );
    }

    if ((this.context as AppContextValue).store.mobile) {
      return this.renderMobile(game);
    }

    const isToday = game.id === gameDateString();
    const start = this.needsStart();
    const disabled = locked || hareDone;

    return (
      <>
        <div class="board-frame">
          <div class="pane pane--mid">
            <section class="panel letter-box">
              <header class="game__head">
                <h1 class="title">{isToday ? "Today's game" : game.date}</h1>
                <div class="game__controls">
                  {isToday && <Timer msLeft={this.hareMsLeft()} done={hare?.done} />}
                  <button
                    type="button"
                    class="iconbtn"
                    title="Shuffle letters (Space)"
                    aria-label="Shuffle letters"
                    onClick={this.shuffle}
                  >
                    <Icon name="shuffle" size={18} />
                  </button>
                </div>
              </header>

              {locked && (
                <p class="notice">
                  You revealed this game, so it's locked.
                  <a href={`/archive/${game.id}`}> See the board</a>
                </p>
              )}

              <Letters
                letters={order.length ? order : game.letters}
                onPick={this.pick}
                disabled={disabled || start}
                masked={start}
              />
              <WordEntry
                value={draft}
                onInput={(value) => {
                  const allowed = this.allowed();
                  const filtered = value
                    .split("")
                    .filter((ch) => allowed.has(ch))
                    .join("");
                  if (filtered.length < value.length) beep();
                  else if (filtered.length) click(filtered.length - 1);
                  if (filtered.length) this.ensureTimerStarted();
                  this.setState({ draft: filtered, message: null });
                }}
                onSubmit={this.tryWord}
                disabled={disabled || start}
              />

              {start && (
                <button
                  type="button"
                  class="btn btn--primary btn--block start-btn"
                  onClick={this.beginGame}
                >
                  Click or type to start
                </button>
              )}

              <div class="flash-slot">
                {message && (
                  <p class={message.tone === "ok" ? "flash flash--ok" : "flash flash--err"}>
                    {message.text}
                  </p>
                )}
              </div>
            </section>

            <FoundWords
              words={found}
              score={this.score()}
              maxLength={game.longestSeedLength}
              minLength={MIN_WORD_LENGTH}
              counts={game.counts}
              view={view}
              onView={(next) => this.setState({ view: next })}
              onCheat={start ? undefined : this.startCheat}
            />
          </div>
        </div>

        {this.renderOverlays()}
      </>
    );
  }

  /** The reveal-answers dialogs and the "time's up" modal (shared by layouts). */
  private renderOverlays() {
    const { hareDone, cheatConfirming, cheating, cheatWords } = this.state;
    return (
      <>
        {hareDone && (
          <HareOverlay hareScore={this.hareScore()} onContinue={this.continueAfterHare} />
        )}

        {cheatConfirming && (
          <Modal title="Reveal every answer?" onClose={this.cancelCheat}>
            <p>
              You'll see every word you missed. Once revealed you can{" "}
              <strong>never play this game again</strong>.
            </p>
            <div class="modal__actions">
              <button type="button" class="btn btn--ghost" onClick={this.cancelCheat}>
                Cancel
              </button>
              <button
                type="button"
                class="btn btn--danger"
                disabled={cheating}
                onClick={this.cheat}
              >
                {cheating ? "Revealing…" : "Reveal"}
              </button>
            </div>
          </Modal>
        )}

        {cheatWords && (
          <Modal
            title={`Words you missed (${cheatWords.length})`}
            onClose={() => this.setState({ cheatWords: null })}
          >
            {cheatWords.length === 0 ? (
              <p class="muted">You found every word — nothing missed!</p>
            ) : (
              <div class="peek-words">
                {cheatWords.map((word) => (
                  <span class="chip" key={word}>
                    {word}
                  </span>
                ))}
              </div>
            )}
          </Modal>
        )}
      </>
    );
  }

  /**
   * Phone layout: a focused board — status row, a wheel of letter circles with a
   * start/submit centre, the word being built, and a bottom drawer.
   */
  private renderMobile(game: GameView) {
    const {
      locked,
      draft,
      message,
      found,
      order,
      hare,
      hareDone,
      drawerOpen,
    } = this.state;
    const isToday = game.id === gameDateString();
    const start = this.needsStart();
    const disabled = locked || hareDone;
    // The word row shows the draft while typing, else the last result, colored.
    const rowWord = draft || message?.word || "";
    const rowTone = draft ? "" : (message?.tone ?? "");
    const total = game.counts.reduce((sum, c) => sum + c.count, 0);

    const letters = order.length ? order : game.letters;
    const n = letters.length;
    const radius = 37;
    const positions = letters.map((letter, i) => {
      const angle = -90 + (360 / n) * i;
      const rad = (angle * Math.PI) / 180;
      return { letter, x: 50 + radius * Math.cos(rad), y: 50 + radius * Math.sin(rad) };
    });

    return (
      <>
        <div class="mgame">
          <div class="mgame__top">
            <span class="mgame__timer">
              {isToday && <Timer msLeft={this.hareMsLeft()} done={hare?.done} />}
            </span>
            <span class="mgame__pts">
              <strong>{this.score()}</strong> pts
            </span>
          </div>

          {locked && (
            <p class="notice">
              You revealed this game, so it's locked.
              <a href={`/archive/${game.id}`}> See the board</a>
            </p>
          )}

          <div class="mgame__wheelwrap">
            <div class="mgame__wheel">
              {positions.map(({ letter, x, y }) => (
                <button
                  type="button"
                  key={letter}
                  class="mkey"
                  style={{ left: `${x}%`, top: `${y}%` }}
                  disabled={disabled || start}
                  onClick={() => this.pick(letter)}
                >
                  {start ? "" : letter}
                </button>
              ))}
              <button
                type="button"
                class={start ? "mkey mkey--center mkey--start" : "mkey mkey--center"}
                disabled={disabled}
                title={start ? "Start" : draft ? "Submit word" : "Shuffle letters"}
                aria-label={start ? "Start" : draft ? "Submit word" : "Shuffle letters"}
                onClick={start ? this.beginGame : draft ? this.tryWord : this.shuffle}
              >
                <Icon name={start ? "start" : draft ? "check" : "shuffle"} size={26} />
              </button>
            </div>
          </div>

          <div class="mgame__word">
            <span class={rowTone ? `mgame__draft mgame__draft--${rowTone}` : "mgame__draft"}>
              {rowWord}
              {!draft && message?.tone === "ok" && message.points ? (
                <span class="mgame__pts"> +{message.points}</span>
              ) : null}
            </span>
            {draft && !disabled && (
              <button
                type="button"
                class="mgame__clear"
                title="Clear"
                aria-label="Clear"
                onClick={() => this.setState({ draft: "", message: null })}
              >
                <Icon name="close" size={16} />
              </button>
            )}
          </div>

          <div class="mgame__words">
            {found.length}/{total} words found
          </div>
        </div>

        <MobileDrawer
          open={drawerOpen}
          onToggle={(open) => this.setState({ drawerOpen: open })}
          gameId={game.id}
          words={found}
          counts={game.counts}
          maxLength={game.longestSeedLength}
          minLength={MIN_WORD_LENGTH}
          onCheat={start ? undefined : this.startCheat}
        />

        {this.renderOverlays()}
      </>
    );
  }
}

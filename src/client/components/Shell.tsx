import { Component, type ComponentChildren } from "preact";
import { route } from "preact-router";
import { AppContext, type AppContextValue } from "../context";
import { gameDateString } from "../time";
import { Icon } from "./icons";
import { Modal } from "./Modal";
import { HelpContent } from "./HelpContent";
import { OfflineNotice } from "./OfflineNotice";

/** Earliest playable date (mirrors the server's MIN_GAME_DATE). */
const MIN_DATE = "2026-01-01";

interface State {
  helpOpen: boolean;
}

/**
 * App frame. A single minimal bar — the game date (tap to pick another), a help
 * button and the account — with the game filling the rest. The whole app is a
 * centred column (phone-width) on larger screens.
 */
export class Shell extends Component<{ children?: ComponentChildren }, State> {
  static contextType = AppContext;

  state: State = { helpOpen: false };

  private dateEl: HTMLInputElement | null = null;

  private setDateRef = (el: HTMLInputElement | null): void => {
    this.dateEl = el;
  };

  /** Open the native date picker for the top-bar date. */
  private openPicker = (): void => {
    const el = this.dateEl;
    if (!el) return;
    const picker = (el as HTMLInputElement & { showPicker?: () => void }).showPicker;
    try {
      if (picker) picker.call(el);
      else el.focus();
    } catch {
      el.focus();
    }
  };

  /** Open the picked date's game (or today's). */
  private pickDate = (event: Event): void => {
    const value = (event.target as HTMLInputElement).value;
    if (!value) return;
    route(value === gameDateString() ? "/" : `/play/${value}`);
  };

  render() {
    const ctx = this.context as AppContextValue | null;
    const path = ctx?.store.path ?? "/";
    const session = ctx?.store.session ?? null;
    // The game board uses the full width; other pages stay narrow.
    const game = path === "/" || path.startsWith("/play");
    const accountLabel = session?.username ?? "Profile";

    const today = gameDateString();
    let date = today;
    let title = "Today";
    if (path.startsWith("/play/")) {
      date = path.slice("/play/".length);
      title = date === today ? "Today" : date;
    }

    return (
      <div class="shell">
        <header class="mtopbar">
          {game ? (
            <span class="mtopbar__date">
              <button
                type="button"
                class="mtopbar__datebtn"
                title="Pick a date"
                aria-label="Pick a date"
                onClick={this.openPicker}
              >
                {title}
              </button>
              <input
                ref={this.setDateRef}
                type="date"
                class="mtopbar__dateinput"
                min={MIN_DATE}
                max={today}
                value={date}
                aria-label="Game date"
                onChange={this.pickDate}
              />
            </span>
          ) : (
            <a href="/" class="mtopbar__btn" aria-label="Back" title="Back">
              <Icon name="back" size={20} />
            </a>
          )}
          {game && (
            <div class="mtopbar__actions">
              <button
                type="button"
                class="mtopbar__btn"
                title="How to play"
                aria-label="How to play"
                onClick={() => this.setState({ helpOpen: true })}
              >
                <Icon name="help" size={20} />
              </button>
              <a
                href="/profile"
                class="mtopbar__btn"
                title={accountLabel}
                aria-label={accountLabel}
              >
                <Icon name="account" size={20} />
              </a>
            </div>
          )}
        </header>
        <OfflineNotice />
        <main class={game ? "content content--mgame" : "content"}>{this.props.children}</main>
        {this.state.helpOpen && (
          <Modal title="How to play" onClose={() => this.setState({ helpOpen: false })}>
            <HelpContent />
          </Modal>
        )}
      </div>
    );
  }
}

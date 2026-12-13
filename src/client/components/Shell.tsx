import { Component, type ComponentChildren } from "preact";
import { route } from "preact-router";
import { AppContext, type AppContextValue } from "../context";
import { gameDateString } from "../time";
import { cx } from "../cx";
import { Icon } from "./icons";
import { Modal } from "./Modal";
import { HelpContent } from "./HelpContent";
import { OfflineNotice } from "./OfflineNotice";

interface State {
  helpOpen: boolean;
}

/**
 * App frame. A single minimal bar — the game date (tap to open the calendar), a
 * help button and the account — with the game filling the rest. The whole app is
 * a centred column (phone-width) on larger screens.
 */
export class Shell extends Component<{ children?: ComponentChildren }, State> {
  static contextType = AppContext;

  state: State = { helpOpen: false };

  render() {
    const ctx = this.context as AppContextValue | null;
    const path = ctx?.store.path ?? "/";
    const session = ctx?.store.session ?? null;
    // The game board uses the full width; other pages stay narrow.
    const game = path === "/" || path.startsWith("/play");
    const accountLabel = session?.username ?? "Profile";

    const today = gameDateString();
    let gameDate = today;
    if (path.startsWith("/play/")) gameDate = path.slice("/play/".length);
    const title = gameDate === today ? "Today" : gameDate;

    return (
      <div class="shell">
        <header class="mtopbar">
          {game ? (
            <button
              type="button"
              class="mtopbar__datebtn"
              title="Open the calendar"
              aria-label="Open the calendar"
              onClick={() => route(`/calendar/${gameDate}`)}
            >
              {title}
            </button>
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
        <main class={cx("content", game && "content--mgame")}>{this.props.children}</main>
        {this.state.helpOpen && (
          <Modal title="How to play" onClose={() => this.setState({ helpOpen: false })}>
            <HelpContent />
          </Modal>
        )}
      </div>
    );
  }
}

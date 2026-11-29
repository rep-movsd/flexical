import { Component, type ComponentChildren } from "preact";
import { AppContext, type AppContextValue } from "../context";
import { gameDateString } from "../time";
import { Icon } from "./icons";
import { Modal } from "./Modal";
import { HelpContent } from "./HelpContent";

interface State {
  helpOpen: boolean;
}

/**
 * App frame. A single minimal bar (the game date or a back arrow, a help button
 * and the account) with the game filling the rest. The whole app is a centred
 * column (phone-width) on larger screens.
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
    const accountLabel = session?.username ?? "Sign in";

    let title = "Today";
    if (path.startsWith("/play/")) {
      const date = path.slice("/play/".length);
      title = date === gameDateString() ? "Today" : date;
    }

    return (
      <div class="shell">
        <header class="mtopbar">
          {game ? (
            <span class="mtopbar__title">{title}</span>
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
                href={session ? "/profile" : "/signin"}
                class="mtopbar__btn"
                title={accountLabel}
                aria-label={accountLabel}
              >
                <Icon name="account" size={20} />
              </a>
            </div>
          )}
        </header>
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

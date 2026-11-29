import { Component, type ComponentChildren } from "preact";
import { AppContext, type AppContextValue } from "../context";
import { gameDateString } from "../time";
import { Icon, type IconName } from "./icons";
import { Modal } from "./Modal";
import { HelpContent } from "./HelpContent";

interface NavItem {
  href: string;
  label: string;
  icon: IconName;
}

const ITEMS: NavItem[] = [
  { href: "/", label: "Play", icon: "play" },
  { href: "/archive", label: "Archive", icon: "archive" },
  { href: "/leaderboard", label: "Leaderboard", icon: "leaderboard" },
  { href: "/opponents", label: "Opponents", icon: "opponents" },
];

interface State {
  helpOpen: boolean;
}

/**
 * App frame. On phones it's a minimal bar (the game date, a help button and the
 * account) with the game filling the rest; on desktop it keeps the full sticky nav.
 */
export class Shell extends Component<{ children?: ComponentChildren }, State> {
  static contextType = AppContext;

  state: State = { helpOpen: false };

  render() {
    const ctx = this.context as AppContextValue | null;
    const path = ctx?.store.path ?? "/";
    const session = ctx?.store.session ?? null;
    const mobile = ctx?.store.mobile ?? false;
    // The game board uses the full screen width; other pages stay narrow.
    const wide = path === "/" || path.startsWith("/play");
    const accountLabel = session?.username ?? "Sign in";

    if (mobile) {
      let title = "Today";
      if (path.startsWith("/play/")) {
        const date = path.slice("/play/".length);
        title = date === gameDateString() ? "Today" : date;
      }
      return (
        <div class="shell">
          <header class="mtopbar">
            {wide ? (
              <span class="mtopbar__title">{title}</span>
            ) : (
              <a href="/" class="mtopbar__btn" aria-label="Back" title="Back">
                <Icon name="back" size={20} />
              </a>
            )}
            {wide && (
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
          <main class={wide ? "content content--mgame" : "content"}>{this.props.children}</main>
          {this.state.helpOpen && (
            <Modal title="How to play" onClose={() => this.setState({ helpOpen: false })}>
              <HelpContent />
            </Modal>
          )}
        </div>
      );
    }

    return (
      <div class="shell">
        <header class="topbar">
          <a href="/" class="brand">
            Flexical
          </a>
          <nav class="topbar__links" aria-label="Main">
            {ITEMS.map((item) => (
              <a
                key={item.href}
                href={item.href}
                class={isActive(path, item.href) ? "navicon navicon--active" : "navicon"}
                title={item.label}
                aria-label={item.label}
              >
                <Icon name={item.icon} />
              </a>
            ))}
            <a
              href={session ? "/profile" : "/signin"}
              class="navicon navicon--account"
              title={accountLabel}
              aria-label={accountLabel}
            >
              <Icon name="account" />
            </a>
          </nav>
        </header>
        <main class={wide ? "content content--wide" : "content"}>{this.props.children}</main>
      </div>
    );
  }
}

function isActive(path: string, href: string): boolean {
  return href === "/" ? path === "/" : path.startsWith(href);
}

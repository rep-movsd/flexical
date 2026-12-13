import { Component } from "preact";
import { Route, Router } from "preact-router";
import { Api } from "./api";
import { Store } from "./store";
import { AppContext } from "./context";
import { unlockSound } from "./sound";
import { APP_BUILD, APP_VERSION } from "./version";
import { Shell } from "./components/Shell";
import { GameScreen } from "./screens/GameScreen";
import { ArchiveScreen } from "./screens/ArchiveScreen";
import { CalendarScreen } from "./screens/CalendarScreen";
import { LeaderboardScreen } from "./screens/LeaderboardScreen";
import { OpponentsScreen } from "./screens/OpponentsScreen";
import { AuthScreen } from "./screens/AuthScreen";
import { ProfileScreen } from "./screens/ProfileScreen";
import { NotFound } from "./screens/NotFound";

interface State {
  /** The title splash has been shown for its minimum time. */
  splashDone: boolean;
}

/**
 * Root component. Owns the Api client and the Store, resolves the initial
 * session, and re-renders the tree whenever the store changes.
 */
export class App extends Component<{}, State> {
  private readonly api = new Api();
  private readonly store = new Store();

  private unsubscribe?: () => void;
  private splashTimer?: ReturnType<typeof setTimeout>;
  private unlock = (): void => unlockSound();

  state: State = { splashDone: false };

  componentDidMount(): void {
    this.unsubscribe = this.store.subscribe(() => this.setState({}));

    // Unlock audio on the first user gesture (mobile autoplay policy).
    window.addEventListener("pointerdown", this.unlock, { once: true });
    window.addEventListener("keydown", this.unlock, { once: true });

    // Show the title splash for a beat on app open.
    this.splashTimer = setTimeout(() => this.setState({ splashDone: true }), 1000);

    this.api
      .getSession()
      .then((user) => this.store.setSession(user))
      .catch(() => this.store.setSession(null))
      .finally(() => this.store.setBooted(true));
  }

  componentWillUnmount(): void {
    this.unsubscribe?.();
    if (this.splashTimer) clearTimeout(this.splashTimer);
    window.removeEventListener("pointerdown", this.unlock);
    window.removeEventListener("keydown", this.unlock);
  }

  render() {
    if (!this.store.booted || !this.state.splashDone) {
      return (
        <div class="splash">
          <span class="splash__title">Flexical</span>
          <span class="splash__version" title={`build ${APP_BUILD}`}>
            v{APP_VERSION}
          </span>
        </div>
      );
    }

    return (
      <AppContext.Provider value={{ api: this.api, store: this.store }}>
        <Shell>
          <Router onChange={(e: { url: string }) => this.store.setPath(e.url)}>
            <Route path="/" component={GameScreen} />
            <Route path="/play/:date" component={GameScreen} />
            <Route path="/archive" component={ArchiveScreen} />
            <Route path="/archive/:date" component={ArchiveScreen} />
            <Route path="/calendar" component={CalendarScreen} />
            <Route path="/calendar/:date" component={CalendarScreen} />
            <Route path="/leaderboard" component={LeaderboardScreen} />
            <Route path="/opponents" component={OpponentsScreen} />
            <Route path="/signin" component={AuthScreen} />
            <Route path="/profile" component={ProfileScreen} />
            <Route default component={NotFound} />
          </Router>
        </Shell>
      </AppContext.Provider>
    );
  }
}

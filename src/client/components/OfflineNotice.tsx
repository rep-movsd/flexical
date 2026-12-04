import { Component } from "preact";
import { Icon } from "./icons";

/**
 * A thin banner shown whenever the browser reports it's offline. Flexical is
 * server-backed (games, words, leaderboard), so nothing works without a
 * connection — this makes that obvious instead of failing silently.
 */
export class OfflineNotice extends Component {
  state = { offline: typeof navigator !== "undefined" && !navigator.onLine };

  private update = (): void => this.setState({ offline: !navigator.onLine });

  componentDidMount(): void {
    window.addEventListener("online", this.update);
    window.addEventListener("offline", this.update);
    this.update();
  }

  componentWillUnmount(): void {
    window.removeEventListener("online", this.update);
    window.removeEventListener("offline", this.update);
  }

  render() {
    if (!this.state.offline) return null;
    return (
      <div class="offline" role="status" aria-live="polite">
        <Icon name="warning" size={15} />
        <span>You're offline — Flexical needs a connection to play.</span>
      </div>
    );
  }
}

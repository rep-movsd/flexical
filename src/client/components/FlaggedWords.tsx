import { Component } from "preact";
import { AppContext, type AppContextValue } from "../context";
import type { FlaggedWord } from "../../shared/types";

interface State {
  loading: boolean;
  words: FlaggedWord[];
  error: string | null;
}

/** Tester-only list of every word flagged for the dictionary. */
export class FlaggedWords extends Component<Record<string, never>, State> {
  static contextType = AppContext;

  state: State = { loading: true, words: [], error: null };
  private alive = true;

  componentDidMount(): void {
    const { api } = this.context as AppContextValue;
    api
      .listFlaggedWords()
      .then((words) => this.alive && this.setState({ words, loading: false }))
      .catch(
        () => this.alive && this.setState({ loading: false, error: "Could not load the list." }),
      );
  }

  componentWillUnmount(): void {
    this.alive = false;
  }

  render() {
    const { loading, words, error } = this.state;
    return (
      <section class="panel">
        <h2 class="panel__title">Flagged words ({words.length})</h2>
        {loading && <p class="muted">Loading…</p>}
        {error && <p class="error">{error}</p>}
        {!loading && !error && words.length === 0 && <p class="muted">No words flagged yet.</p>}
        {words.length > 0 && (
          <ul class="flagged">
            {words.map((entry) => (
              <li class="flagged__row" key={entry.word}>
                <span class="found__word">{entry.word}</span>
                <span class="muted">{entry.username ?? "unknown"}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    );
  }
}

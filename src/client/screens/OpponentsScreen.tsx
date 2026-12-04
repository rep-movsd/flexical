import { Component } from "preact";
import { AppContext, type AppContextValue } from "../context";
import type { OpponentResponse } from "../../shared/types";
import { cx } from "../cx";
import { BadgeIcons } from "../components/BadgeIcons";

interface Props {
  /** Rendered inside another container (no page wrapper or title). */
  embedded?: boolean;
}

interface State {
  query: string;
  loading: boolean;
  error: string | null;
  data: OpponentResponse | null;
}

/** Look up a player and list every daily score they've recorded. */
export class OpponentsScreen extends Component<Props, State> {
  static contextType = AppContext;

  state: State = { query: "", loading: false, error: null, data: null };
  private alive = true;
  /** Cancels an in-flight lookup when a newer one starts or we unmount. */
  private abort?: AbortController;

  componentDidMount(): void {
    const initial = new URLSearchParams(window.location.search).get("u");
    if (initial) {
      this.setState({ query: initial });
      this.load(initial);
    }
  }

  componentWillUnmount(): void {
    this.alive = false;
    this.abort?.abort();
  }

  private load(username: string): void {
    const name = username.trim();
    if (!name) return;
    this.abort?.abort();
    const abort = new AbortController();
    this.abort = abort;
    this.setState({ loading: true, error: null, data: null });
    const { api } = this.context as AppContextValue;
    api
      .getOpponentScores(name, abort.signal)
      .then((data) => {
        if (this.alive && !abort.signal.aborted) this.setState({ data, loading: false });
      })
      .catch(() => {
        if (abort.signal.aborted) return;
        if (this.alive) this.setState({ loading: false, error: "No scores found for that player." });
      });
  }

  private submit = (event: Event): void => {
    event.preventDefault();
    this.load(this.state.query);
  };

  render() {
    const { query, loading, error, data } = this.state;
    const embedded = this.props.embedded ?? false;

    const body = (
      <>
        <form class="opponent__form" onSubmit={this.submit}>
          <input
            class="field__input"
            placeholder="Username"
            autoComplete="off"
            autoCapitalize="off"
            autoCorrect="off"
            spellcheck={false}
            value={query}
            onInput={(event) => this.setState({ query: (event.target as HTMLInputElement).value })}
          />
          <button type="submit" class="btn btn--primary">
            Show scores
          </button>
        </form>

        {loading && <p class="muted">Loading…</p>}
        {error && <p class="error">{error}</p>}

        {data && (
          <>
            <p class="opponent__summary">
              <strong>{data.username}</strong>
              <span class="muted">
                {" "}
                · {data.total} points · {data.games} {data.games === 1 ? "game" : "games"}
              </span>
            </p>
            {data.rows.length === 0 ? (
              <p class="muted">No games played yet.</p>
            ) : (
              <div class={cx("opponent__list", embedded && "opponent__list--flat")}>
                <table class="board">
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th class="board__num">Hare</th>
                      <th class="board__num">Total</th>
                      <th class="board__num">Words</th>
                      <th>Badges</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.rows.map((row) => (
                      <tr key={row.date}>
                        <td>
                          <a href={`/archive/${row.date}`}>{row.date}</a>
                        </td>
                        <td class="board__num">{row.harePlayed ? row.hareScore : "—"}</td>
                        <td class="board__num">{row.score}</td>
                        <td class="board__num">{row.wordsFound}</td>
                        <td>
                          <BadgeIcons badges={row.badges} showEmpty />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </>
    );

    if (embedded) return <div class="mboard">{body}</div>;

    return (
      <div class="page page--narrow">
        <h1 class="title">Opponents</h1>
        <p class="muted">Look up a player and see every daily score they've recorded.</p>
        {body}
      </div>
    );
  }
}

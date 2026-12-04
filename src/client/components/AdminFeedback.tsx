import { Component } from "preact";
import { AppContext, type AppContextValue } from "../context";
import type { FeedbackEntry } from "../../shared/types";
import { Icon } from "./icons";

interface State {
  loading: boolean;
  feedback: FeedbackEntry[];
  error: string | null;
  busy: boolean;
  confirmingClear: boolean;
}

/** Admin-only pane: read the anonymous feedback and clear it. */
export class AdminFeedback extends Component<Record<string, never>, State> {
  static contextType = AppContext;

  state: State = {
    loading: true,
    feedback: [],
    error: null,
    busy: false,
    confirmingClear: false,
  };
  private alive = true;

  componentDidMount(): void {
    this.load();
  }

  componentWillUnmount(): void {
    this.alive = false;
  }

  private load(): void {
    const { api } = this.context as AppContextValue;
    this.setState({ loading: true, error: null });
    api
      .listFeedback()
      .then((feedback) => this.alive && this.setState({ feedback, loading: false }))
      .catch(
        () => this.alive && this.setState({ loading: false, error: "Could not load feedback." }),
      );
  }

  private remove = async (id: string): Promise<void> => {
    const { api } = this.context as AppContextValue;
    this.setState({ busy: true });
    try {
      await api.deleteFeedback(id);
      if (!this.alive) return;
      this.setState((prev) => ({
        busy: false,
        feedback: prev.feedback.filter((entry) => entry.id !== id),
      }));
    } catch {
      if (this.alive) this.setState({ busy: false, error: "Could not delete that message." });
    }
  };

  private clearAll = async (): Promise<void> => {
    const { api } = this.context as AppContextValue;
    this.setState({ busy: true, confirmingClear: false });
    try {
      await api.clearFeedback();
      if (!this.alive) return;
      this.setState({ busy: false, feedback: [] });
    } catch {
      if (this.alive) this.setState({ busy: false, error: "Could not clear feedback." });
    }
  };

  render() {
    const { loading, feedback, error, busy, confirmingClear } = this.state;
    return (
      <section class="panel">
        <div class="fbadmin__head">
          <h2 class="panel__title">Feedback ({feedback.length})</h2>
          {feedback.length > 0 &&
            (confirmingClear ? (
              <span class="fbadmin__confirm">
                <button
                  type="button"
                  class="btn btn--danger btn--tiny"
                  disabled={busy}
                  onClick={this.clearAll}
                >
                  {busy ? "Clearing…" : "Clear all"}
                </button>
                <button
                  type="button"
                  class="btn btn--ghost btn--tiny"
                  onClick={() => this.setState({ confirmingClear: false })}
                >
                  Cancel
                </button>
              </span>
            ) : (
              <button
                type="button"
                class="btn btn--ghost btn--tiny"
                onClick={() => this.setState({ confirmingClear: true })}
              >
                Clear all
              </button>
            ))}
        </div>

        {loading && <p class="muted">Loading…</p>}
        {error && <p class="error">{error}</p>}
        {!loading && !error && feedback.length === 0 && <p class="muted">No feedback yet.</p>}

        {feedback.length > 0 && (
          <ul class="fbadmin">
            {feedback.map((entry) => (
              <li class="fbadmin__row" key={entry.id}>
                <p class="fbadmin__msg">{entry.message}</p>
                <div class="fbadmin__meta">
                  <span class="muted">{new Date(entry.createdAt).toLocaleString()}</span>
                  <button
                    type="button"
                    class="iconbtn"
                    title="Delete this message"
                    aria-label="Delete this message"
                    disabled={busy}
                    onClick={() => void this.remove(entry.id)}
                  >
                    <Icon name="close" size={14} />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    );
  }
}

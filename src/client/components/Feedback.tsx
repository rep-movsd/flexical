import { Component } from "preact";
import { AppContext, type AppContextValue } from "../context";
import { deviceId } from "../device";
import { cx } from "../cx";

/** Longest message the UI allows (the API enforces this too). */
const MAX = 200;

interface State {
  text: string;
  remaining: number | null;
  busy: boolean;
  message: { text: string; kind: "ok" | "err" } | null;
}

/** Anonymous feedback box on the profile page (up to 4 per device). */
export class Feedback extends Component<Record<string, never>, State> {
  static contextType = AppContext;

  state: State = { text: "", remaining: null, busy: false, message: null };
  private alive = true;

  componentDidMount(): void {
    const { api } = this.context as AppContextValue;
    api
      .feedbackStatus(deviceId())
      .then((r) => this.alive && this.setState({ remaining: r.remaining }))
      .catch(() => undefined);
  }

  componentWillUnmount(): void {
    this.alive = false;
  }

  private submit = async (event: Event): Promise<void> => {
    event.preventDefault();
    const text = this.state.text.trim();
    if (!text || this.state.busy) return;
    if (text.length > MAX) {
      this.setState({ message: { text: `Keep it under ${MAX} characters.`, kind: "err" } });
      return;
    }
    this.setState({ busy: true, message: null });
    const { api } = this.context as AppContextValue;
    try {
      const result = await api.sendFeedback(deviceId(), text);
      if (!this.alive) return;
      this.setState({
        busy: false,
        text: "",
        remaining: result.remaining,
        message: { text: "Thanks — your feedback was sent.", kind: "ok" },
      });
    } catch (error) {
      if (!this.alive) return;
      this.setState({
        busy: false,
        message: {
          text: error instanceof Error ? error.message : "Could not send feedback.",
          kind: "err",
        },
      });
    }
  };

  render() {
    const { text, remaining, busy, message } = this.state;
    const done = remaining === 0;
    return (
      <section class="panel feedback">
        <h2 class="panel__title">Feedback</h2>
        {done ? (
          <p class="muted">You've used all your feedback for this device — thanks!</p>
        ) : (
          <>
            <p class="muted">
              Anonymous. Tell us anything, up to {MAX} characters
              {remaining !== null ? ` · ${remaining} left` : ""}.
            </p>
            <form onSubmit={this.submit}>
              <textarea
                class="feedback__input"
                maxLength={MAX}
                rows={4}
                placeholder="Your feedback…"
                value={text}
                onInput={(event) =>
                  this.setState({
                    text: (event.target as HTMLTextAreaElement).value,
                    message: null,
                  })
                }
              />
              <div class="feedback__foot">
                <span class="muted">
                  {text.length}/{MAX}
                </span>
                <button type="submit" class="btn btn--primary" disabled={busy || !text.trim()}>
                  {busy ? "Sending…" : "Send"}
                </button>
              </div>
            </form>
          </>
        )}
        {message && (
          <p class={cx("flash", message.kind === "ok" ? "flash--ok" : "flash--err")}>
            {message.text}
          </p>
        )}
      </section>
    );
  }
}

import { Component } from "preact";
import { route } from "preact-router";
import { AppContext, type AppContextValue } from "../context";
import { ApiRequestError } from "../api";
import { resetDevice } from "../device";
import { clearHareTimers } from "../hare";
import { cx } from "../cx";
import { passwordProblem } from "../../shared/password";

interface State {
  mode: "login" | "register";
  username: string;
  password: string;
  busy: boolean;
  error: string | null;
  /** Machine code from the last failure, used to tailor the hint. */
  errorCode: string | null;
}

/** Combined sign-in / register screen with a mode toggle. */
export class AuthScreen extends Component<{}, State> {
  static contextType = AppContext;

  state: State = {
    mode: "login",
    username: "",
    password: "",
    busy: false,
    error: null,
    errorCode: null,
  };

  private submit = async (event: Event): Promise<void> => {
    event.preventDefault();
    if (this.state.busy) return;
    this.setState({ busy: true, error: null, errorCode: null });

    const { api, store } = this.context as AppContextValue;
    const { mode, username, password } = this.state;

    if (mode === "register") {
      const problem = passwordProblem(password);
      if (problem) {
        this.setState({ busy: false, error: problem, errorCode: "weak_password" });
        return;
      }
    }

    try {
      const user =
        mode === "register"
          ? await api.register(username, password)
          : await api.login(username, password);
      // Signing in starts a fresh session: forget the anonymous device id and
      // any locally tracked hare timers (neither is tied to the account). Sound
      // preferences are deliberately kept.
      resetDevice();
      clearHareTimers();
      store.setSession(user);
      route("/");
    } catch (error) {
      const isApi = error instanceof ApiRequestError;
      this.setState({
        busy: false,
        error: isApi ? error.message : "Something went wrong.",
        errorCode: isApi ? error.code : null,
      });
    }
  };

  private switchMode(mode: "login" | "register"): void {
    this.setState({ mode, error: null, errorCode: null });
  }

  render() {
    const { mode, username, password, busy, error, errorCode } = this.state;
    const isRegister = mode === "register";
    const suggestRegister = !isRegister && errorCode === "invalid_credentials";

    return (
      <div class="page page--narrow">
        <section class="panel auth">
          <h1 class="title">{isRegister ? "Create an account" : "Welcome back"}</h1>
          <p class="muted">
            Accounts keep your stats and put you on the leaderboard. You can play without one.
          </p>
          <p class="muted">
            <strong>No email needed</strong> — just pick a username and password. There's{" "}
            <strong>no password recovery</strong>, so choose something you'll remember.
          </p>

          <div class="tabs">
            <button
              type="button"
              class={cx("tabs__tab", !isRegister && "tabs__tab--active")}
              onClick={() => this.switchMode("login")}
            >
              Sign in
            </button>
            <button
              type="button"
              class={cx("tabs__tab", isRegister && "tabs__tab--active")}
              onClick={() => this.switchMode("register")}
            >
              Register
            </button>
          </div>

          <form class="form" onSubmit={this.submit}>
            <label class="field">
              <span class="field__label">Username</span>
              <input
                class="field__input"
                name="username"
                value={username}
                autoComplete="username"
                autoCapitalize="off"
                autoCorrect="off"
                spellcheck={false}
                onInput={(event) =>
                  this.setState({ username: (event.target as HTMLInputElement).value })
                }
              />
            </label>
            <label class="field">
              <span class="field__label">Password</span>
              <input
                class="field__input"
                name="password"
                type="password"
                value={password}
                autoComplete={isRegister ? "new-password" : "current-password"}
                onInput={(event) =>
                  this.setState({ password: (event.target as HTMLInputElement).value })
                }
              />
            </label>
            {isRegister && (
              <p class="muted">At least 6 characters, including a letter and a number.</p>
            )}

            {error && <p class="error">{error}</p>}
            {suggestRegister && (
              <p class="muted">
                New here?{" "}
                <a
                  href="#"
                  onClick={(event) => {
                    event.preventDefault();
                    this.switchMode("register");
                  }}
                >
                  Create an account
                </a>{" "}
                instead.
              </p>
            )}

            <button type="submit" class="btn btn--primary btn--block" disabled={busy}>
              {busy ? "Working…" : isRegister ? "Create account" : "Sign in"}
            </button>
          </form>
        </section>
      </div>
    );
  }
}

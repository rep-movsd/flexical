import { Component } from "preact";
import { route } from "preact-router";
import { AppContext, type AppContextValue } from "../context";
import { SoundSettings } from "../components/SoundSettings";
import { FlaggedWords } from "../components/FlaggedWords";
import { AdminFeedback } from "../components/AdminFeedback";
import { Feedback } from "../components/Feedback";
import { hasRole, ROLES } from "../../shared/roles";

/** Account summary, sound settings, and sign-out. */
export class ProfileScreen extends Component {
  static contextType = AppContext;

  private logout = async (): Promise<void> => {
    const { api, store } = this.context as AppContextValue;
    await api.logout().catch(() => undefined);
    store.setSession(null);
    route("/");
  };

  render() {
    const { store } = this.context as AppContextValue;
    const user = store.session;

    if (!user) {
      return (
        <div class="page page--narrow">
          <section class="panel">
            <p class="muted">You're playing as a guest. Sign in to save stats and join the board.</p>
            <a class="btn btn--primary btn--block" href="/signin">
              Sign in
            </a>
          </section>
          <Feedback />
        </div>
      );
    }

    return (
      <div class="page page--narrow">
        <section class="panel profile">
          <div class="profile__row">
            <span class="profile__avatar" aria-hidden="true">
              {user.username.slice(0, 1).toUpperCase()}
            </span>
            <div class="profile__name">{user.username}</div>
          </div>

          <SoundSettings />

          <button type="button" class="btn btn--ghost btn--block" onClick={this.logout}>
            Sign out
          </button>
        </section>

        {hasRole(user.roles, ROLES.tester) && <FlaggedWords />}
        {hasRole(user.roles, ROLES.admin) && <AdminFeedback />}
        <Feedback />
      </div>
    );
  }
}

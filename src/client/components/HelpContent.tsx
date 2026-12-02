import { BadgeIcon } from "./BadgeIcons";

/** The "how to play" copy, shared by the drawer tab and the help modal. */
export function HelpContent() {
  return (
    <div class="help">
      <section class="help__section">
        <h3 class="help__title">Game rules</h3>
        <ul>
          <li>
            Words must be <strong>4+ letters</strong> and use <strong>only the letters shown</strong>
            . You can reuse a letter as often as you like.
          </li>
          <li>
            Longer words score exponentially more. The dictionary is custom, so{" "}
            <strong>inflected words</strong> (e.g. “fewer”, “stones”) are not valid.
          </li>
          <li>
            The letters are taken from one <strong>8–10 letter word</strong> called the{" "}
            <strong>seed</strong>.
          </li>
          <li>
            <BadgeIcon kind="sun" /> you found the hidden seed word.
          </li>
          <li>
            <BadgeIcon kind="star" /> a non-seed word at least as long as the seed.
          </li>
          <li>
            <strong>Every game</strong> — today's, or an older day you haven't played yet — gives
            you <strong>one 3-minute timed attempt</strong>. Your <strong>hare</strong> score is the
            points you've built when the clock runs out.
          </li>
          <li>
            After the timer — and on any day you've already started — keep playing the same game for
            your <strong>tortoise</strong> total. It has no time limit.
          </li>
          <li>A new game arrives every day at midnight IST.</li>
        </ul>
      </section>

      <section class="help__section">
        <h3 class="help__title">Game screen</h3>
        <ul>
          <li>
            The letters stay hidden as <strong>*</strong> until you start — tap the middle button or
            press any key; the timer begins then. It runs top-left, your points sit top-right, and
            your progress (<strong>M/N</strong> words) is at the bottom.
          </li>
          <li>
            The middle button <strong>starts</strong> the game, <strong>submits</strong> the word
            you've built, or <strong>shuffles</strong> the letters when the box is empty.
          </li>
          <li>
            <strong>⌫</strong> deletes a letter; <strong>×</strong> clears the box. <kbd>Space</kbd>{" "}
            shuffles the letters.
          </li>
          <li>
            The top bar shows the <strong>day</strong> — tap it to play an older day — plus a help
            button and your account.
          </li>
          <li>Your words save automatically, so you can come back and keep going.</li>
        </ul>
      </section>

      <section class="help__section">
        <h3 class="help__title">Game stats</h3>
        <p class="muted">Bottom panel → Game stats</p>
        <ul>
          <li>
            Bars show how many of the day's words you've found at each length; the list shows the
            words themselves. <strong>M/N</strong> is your progress for the day.
          </li>
          <li>
            The magic wand <strong>reveals every word you missed</strong> — it <strong>locks</strong>{" "}
            the game for you.
          </li>
        </ul>
      </section>

      <section class="help__section">
        <h3 class="help__title">Leaderboard</h3>
        <p class="muted">Bottom panel → Leaderboard</p>
        <ul>
          <li>
            Pick a <strong>day</strong>, or switch to <strong>All time</strong>.{" "}
            <strong>Hares</strong> ranks timed attempts; <strong>Tortoises</strong> ranks overall
            totals.
          </li>
          <li>
            <strong>Play</strong> opens the selected day's game.
          </li>
          <li>
            <strong>Peek</strong> at another player's words — it <strong>locks</strong> the game for
            you.
          </li>
          <li>
            Find <strong>every</strong> word for the day to earn a 👑 <strong>crown</strong> — on
            Hares if you did it inside your timed attempt, otherwise on Tortoises.
          </li>
        </ul>
      </section>

      <section class="help__section">
        <h3 class="help__title">Opponents</h3>
        <p class="muted">Bottom panel → Opponents</p>
        <ul>
          <li>Look up any player to see every daily score they've recorded.</li>
        </ul>
      </section>

      <section class="help__section">
        <h3 class="help__title">Locked games</h3>
        <ul>
          <li>
            Peeking, or revealing the answers, <strong>locks</strong> that game for you. A locked
            game shows <strong>“Revealed”</strong> where the timer was and can't be played again — so
            only peek or reveal when you're done.
          </li>
        </ul>
      </section>

      <section class="help__section">
        <h3 class="help__title">Account</h3>
        <ul>
          <li>
            An account is just a <strong>username and password</strong> — <strong>no email</strong>,
            and <strong>no password recovery</strong>. You can play without one.
          </li>
        </ul>
      </section>

      <section class="help__section">
        <h3 class="help__title">Feedback</h3>
        <ul>
          <li>
            Send <strong>anonymous feedback</strong> from your <a href="/profile">Profile</a>.
          </li>
        </ul>
      </section>
    </div>
  );
}

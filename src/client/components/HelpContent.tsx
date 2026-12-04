import { BadgeIcon } from "./BadgeIcons";

/** The "how to play" copy, shared by the drawer tab and the help modal. */
export function HelpContent() {
  return (
    <div class="help">
      <section class="help__section">
        <h3 class="help__title">Game rules</h3>
        <ul>
          <li>
            Words must be <strong>4+ letters</strong> and use <strong>only the letters shown</strong>.
            You can reuse a letter as often as you like.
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
            Find <strong>every</strong> word for the day to earn a 👑 <strong>crown</strong> on the
            leaderboard — on <strong>Hares</strong> if you did it inside your timed attempt, otherwise
            on <strong>Tortoises</strong>.
          </li>
        </ul>
      </section>

      <section class="help__section">
        <h3 class="help__title">Hare &amp; tortoise</h3>
        <ul>
          <li>
            <strong>Every game</strong> — today's, or an older day you haven't played yet — gives you{" "}
            <strong>one 3-minute timed attempt</strong>. The letters stay hidden until you start, and
            the clock begins with your first letter.
          </li>
          <li>
            Your <strong>hare</strong> score is the points you've built when the 3 minutes run out.
          </li>
          <li>
            After the timer — and on any day you've already started — keep playing the same game with{" "}
            <strong>no time limit</strong> for your <strong>tortoise</strong> total.
          </li>
          <li>A new game arrives every day at midnight IST.</li>
        </ul>
      </section>

      <section class="help__section">
        <h3 class="help__title">Game screen</h3>
        <ul>
          <li>
            The letters stay hidden as <strong>*</strong> until you start — tap the middle button or
            press any key. The <strong>timer</strong> runs top-left, your <strong>points</strong> sit
            top-right, and your <strong>progress (M/N words)</strong> is at the bottom.
          </li>
          <li>
            The middle button <strong>starts</strong> the game, <strong>submits</strong> the word
            you've built, or <strong>shuffles</strong> the letters when the box is empty.
          </li>
          <li>
            Type on the keyboard or tap the letters. <strong>⌫</strong> deletes a letter;{" "}
            <strong>×</strong> clears the box; <kbd>Space</kbd> shuffles.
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
            Bars show how many of the day's words you've found at each length; the list below shows
            the words themselves. <strong>M/N</strong> is your progress for the day.
          </li>
          <li>
            <strong>Tap a bar</strong> to show only the words of that length; tap it again to show
            all of them.
          </li>
          <li>
            The <strong>sort</strong> button flips the list between typing order and{" "}
            <strong>by length, then alphabetically</strong>.
          </li>
          <li>
            <strong>Tap a word</strong> to see a brief definition from the dictionary.
          </li>
          <li>
            The magic wand <strong>reveals every word you missed</strong>. They join the list in a{" "}
            <strong>different colour</strong> — sorted and filtered just like the words you found —
            and the game is <strong>locked</strong>.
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
            The <strong>eye</strong> next to a player shows how many words they found at each length —
            this <strong>doesn't lock</strong> anything. To see their actual words, use the{" "}
            <strong>Peek</strong> button in that view; that one <strong>locks</strong> the game for
            you.
          </li>
          <li>
            A 👑 <strong>crown</strong> marks a player who found every word that day.
          </li>
        </ul>
      </section>

      <section class="help__section">
        <h3 class="help__title">Opponents</h3>
        <p class="muted">Bottom panel → Opponents</p>
        <ul>
          <li>Look up any player to see every daily score they've recorded.</li>
          <li>Tap a date to open that day's board.</li>
        </ul>
      </section>

      <section class="help__section">
        <h3 class="help__title">Sound &amp; haptics</h3>
        <ul>
          <li>
            Each letter plays a note, with different sounds for a scored word, a rejected word, a
            word you've already found, and shuffling.
          </li>
          <li>
            Set the <strong>volume</strong> (0 = mute) and <strong>octave</strong> in your{" "}
            <a href="/profile">Profile</a>. On a phone the letters also give a small buzz.
          </li>
        </ul>
      </section>

      <section class="help__section">
        <h3 class="help__title">Locked games</h3>
        <ul>
          <li>
            Revealing the answers, or peeking at another player's words, <strong>locks</strong> that
            game for you. A locked game shows <strong>“Revealed”</strong> where the timer was and
            can't be played again — so only reveal or peek when you're done.
          </li>
          <li>A game you revealed keeps showing the words you missed in Game stats.</li>
        </ul>
      </section>

      <section class="help__section">
        <h3 class="help__title">Account</h3>
        <ul>
          <li>
            An account is just a <strong>username and password</strong> — <strong>no email</strong>,
            and <strong>no password recovery</strong>. You can play without one.
          </li>
          <li>
            Signing in keeps your stats and puts you on the leaderboard. Open your{" "}
            <a href="/profile">Profile</a> to sign out.
          </li>
        </ul>
      </section>

      <section class="help__section">
        <h3 class="help__title">Feedback</h3>
        <ul>
          <li>
            Send <strong>anonymous feedback</strong> — up to 200 characters, a few per device — from
            your <a href="/profile">Profile</a>.
          </li>
        </ul>
      </section>
    </div>
  );
}

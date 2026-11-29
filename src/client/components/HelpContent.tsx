import { BadgeIcon } from "./BadgeIcons";

/** The "how to play" copy, shared by the panel, the drawer tab and the modal. */
export function HelpContent() {
  return (
    <div class="help">
      <p>Find as many words as you can from the letters above.</p>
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
          <BadgeIcon kind="sun" /> you found the hidden seed word.
        </li>
        <li>
          <BadgeIcon kind="star" /> a non-seed word at least as long as the seed.
        </li>
        <li>
          <strong>Today's game</strong> gives you one <strong>3-minute timed attempt</strong> — your{" "}
          <strong>hare</strong> score. The letters stay hidden until you start (click or type); the
          timer begins then.
        </li>
        <li>
          After the timer runs out — or on any past day — keep playing for your{" "}
          <strong>tortoise</strong> total. It has no time limit and never expires.
        </li>
        <li>
          <strong>Keys:</strong> <kbd>Space</kbd> shuffles the letters.
        </li>
        <li>A new game arrives every day at midnight IST.</li>
        <li>Your words save automatically, so you can come back and keep going.</li>
        <li>
          Peeking at someone's answers locks that game for you, so only peek when you're done.
        </li>
        <li>
          Replay past days from the <a href="/archive">Archive</a>.
        </li>
      </ul>
    </div>
  );
}

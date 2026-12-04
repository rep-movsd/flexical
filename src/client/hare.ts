// The locally tracked timer state for one game (the 3-minute "hare" attempt).
// It lives in localStorage, keyed by game id, and is deliberately not tied to an
// account — signing in forgets it (see clearHareTimers).

/** localStorage key prefix for a game's locally tracked hare timer. */
const HARE_KEY_PREFIX = "flexical:hare:";

/** The locally-persisted timer state for one game. */
export interface HareState {
  /** When the clock started (ms epoch). 0 = not started yet. */
  startedAt: number;
  /** Words found when the timed window ended (the hare boundary). */
  hareCount: number;
  done: boolean;
}

function hareKey(gameId: string): string {
  return `${HARE_KEY_PREFIX}${gameId}`;
}

export function readHare(gameId: string): HareState | null {
  try {
    const raw = localStorage.getItem(hareKey(gameId));
    return raw ? (JSON.parse(raw) as HareState) : null;
  } catch {
    return null;
  }
}

export function writeHare(gameId: string, state: HareState): void {
  try {
    localStorage.setItem(hareKey(gameId), JSON.stringify(state));
  } catch {
    // ignore (private mode, quota, …)
  }
}

/** Remove every game's local hare timer (called when signing in). */
export function clearHareTimers(): void {
  try {
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const key = localStorage.key(i);
      if (key?.startsWith(HARE_KEY_PREFIX)) localStorage.removeItem(key);
    }
  } catch {
    // ignore (private mode, …)
  }
}

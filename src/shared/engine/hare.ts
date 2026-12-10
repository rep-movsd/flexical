// The timed (hare) attempt boundary, bounded by the server's clock.
//
// The client reports how many of its words were found inside the 3-minute
// window, but the server trusts that only while the window — started on the
// first timed save — is open. Otherwise a late save could claim every word was
// timed. Pure logic, so it is unit-tested.

/** Length of the timed attempt; mirrors the client. */
export const HARE_MS = 3 * 60 * 1000;
/** Tolerance for the client's ~1s save debounce when bounding the window. */
export const HARE_GRACE_MS = 15_000;

export interface HareBoundaryInput {
  /** The client's reported boundary, or null if it isn't running a timed attempt. */
  raw: number | null;
  /** How many words are known now (an upper cap). */
  total: number;
  /** Previously stored boundary, played flag and window start. */
  prevCount: number;
  prevPlayed: number;
  prevStartedAt: number;
  /** Server time in ms. */
  now: number;
}

export interface HareBoundary {
  count: number;
  /** 1 once a timed run has been recorded, else 0. */
  played: number;
  /** Server time the window started (0 when no timed run). */
  startedAt: number;
}

/**
 * Resolve the hare boundary for a save. The boundary may only grow while the
 * window is open; once it closes, it is frozen at its last value.
 */
export function hareBoundary(input: HareBoundaryInput): HareBoundary {
  const { raw, total, prevCount, prevPlayed, prevStartedAt, now } = input;

  if (raw === null && prevPlayed !== 1) {
    return { count: 0, played: 0, startedAt: 0 };
  }

  const startedAt = prevStartedAt || now;
  const windowOpen = now - startedAt <= HARE_MS + HARE_GRACE_MS;
  const count = windowOpen
    ? Math.min(Math.max(prevCount, raw ?? prevCount), total)
    : prevCount;
  return { count, played: 1, startedAt };
}

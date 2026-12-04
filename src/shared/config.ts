// Configuration shared by the client and the Worker.

/**
 * Earliest selectable game date. Games exist for any date (the seed is a hash of
 * the date), so this just bounds the date pickers and rejects out-of-range
 * requests.
 */
export const MIN_GAME_DATE = "2026-01-01";

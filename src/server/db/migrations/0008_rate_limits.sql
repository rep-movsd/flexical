-- Fixed-window rate limiting for the mutating API endpoints. One row per caller
-- key (signed-in user id, else client IP); `window_start` is the start of the
-- current window in ms and `count` the requests seen in it. Rejected requests
-- only read this table, so a flood can't amplify writes.
CREATE TABLE IF NOT EXISTS rate_limits (
  key          TEXT PRIMARY KEY,
  window_start INTEGER NOT NULL,
  count        INTEGER NOT NULL
);

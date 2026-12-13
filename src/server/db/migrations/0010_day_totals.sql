-- Cached per-day answer totals (the calendar's "toughness"). Days with a real
-- `games` row use its stored counts; every other day gets its total computed
-- once and stored here, so a month view doesn't re-scan the whole dictionary on
-- each load.
CREATE TABLE IF NOT EXISTS day_totals (
  date  TEXT PRIMARY KEY,
  total INTEGER NOT NULL
);

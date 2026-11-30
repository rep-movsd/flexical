-- User role flags (a bitfield) and a place for testers to flag words that
-- should be considered for the dictionary.
--
-- Bit 0 (value 1) = tester. To grant it manually:
--   UPDATE users SET roles = roles | 1 WHERE username_lower = '<name>';
-- To revoke:
--   UPDATE users SET roles = roles & ~1 WHERE username_lower = '<name>';

ALTER TABLE users ADD COLUMN roles INTEGER NOT NULL DEFAULT 0;

-- Words a tester thinks should be accepted. `added_by` is the flagger's user id.
CREATE TABLE IF NOT EXISTS custom_words (
  word       TEXT PRIMARY KEY,
  added_by   TEXT,
  created_at INTEGER NOT NULL
);

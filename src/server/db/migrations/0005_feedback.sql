-- Anonymous feedback. `device` is a client-generated id used to cap submissions
-- per device (a soft limit, not a security boundary). No user is stored.
CREATE TABLE IF NOT EXISTS feedback (
  id         TEXT PRIMARY KEY,
  device     TEXT NOT NULL,
  message    TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_feedback_device ON feedback(device);

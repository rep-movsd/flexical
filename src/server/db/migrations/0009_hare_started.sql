-- Server-side clock for the timed (hare) attempt. The client's timer is trusted
-- only up to the first timed save: `hare_started_at` records when the server
-- first saw the run, so the hare boundary can only grow while the 3-minute
-- window is open. Words submitted long afterwards can't inflate the hare score.
ALTER TABLE plays ADD COLUMN hare_started_at INTEGER NOT NULL DEFAULT 0;

-- A game lock can come from two places: revealing every answer (the player
-- should see the missed words again when they reopen the game) or peeking at
-- another player's words (they should not). Track which; rows created before
-- this column existed are treated as peeks (the conservative choice).
ALTER TABLE reveals ADD COLUMN kind TEXT NOT NULL DEFAULT 'peek';

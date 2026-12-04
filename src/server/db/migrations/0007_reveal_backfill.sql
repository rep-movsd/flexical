-- The `kind` column (0006) could not classify rows that already existed, so they
-- all defaulted to 'peek'. That meant games locked by *revealing the answers*
-- before the migration stopped showing the words the player missed. Treat every
-- row created before the 0006 deploy as a reveal; the distinction still applies
-- to locks made after it.
UPDATE reveals
SET kind = 'reveal'
WHERE kind = 'peek'
  AND revealed_at < 1796371125000;

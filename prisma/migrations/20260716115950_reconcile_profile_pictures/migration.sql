-- Reconcile schema that was originally applied outside the migration history.
--
-- profilePicture was added directly on the live database, and the next migration
-- reads it. patrons no longer exists where that migration has already run.
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "profilePicture" TEXT;
ALTER TABLE IF EXISTS "patrons" ADD COLUMN IF NOT EXISTS "profilePicture" TEXT;

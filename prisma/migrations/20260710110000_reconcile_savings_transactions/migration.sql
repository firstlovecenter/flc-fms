-- Reconcile schema that was originally applied outside the migration history.
--
-- savings_transactions was created directly on the live database, so
-- 20260710120000_multi_account_ledger failed on any new one. The guard makes
-- this migration a no-op wherever the table already exists.
DO $$
BEGIN
  IF to_regclass('savings_transactions') IS NOT NULL THEN
    RETURN;
  END IF;

  CREATE TYPE "SavingsTransactionType" AS ENUM ('DEPOSIT', 'WITHDRAWAL');

  CREATE TABLE "savings_transactions" (
    "id" TEXT NOT NULL,
    "type" "SavingsTransactionType" NOT NULL,
    "amount" DECIMAL(10,2) NOT NULL,
    "narration" TEXT NOT NULL,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "savings_transactions_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "savings_transactions_createdById_fkey" FOREIGN KEY ("createdById")
      REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE
  );
  CREATE INDEX "savings_transactions_type_createdAt_idx" ON "savings_transactions"("type", "createdAt");
END $$;

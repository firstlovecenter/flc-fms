-- Reconcile the last objects that were created directly on the live database and
-- never recorded in the migration history. Every statement is conditional, so
-- this is a no-op on a database that already matches schema.prisma.

-- Columns
ALTER TABLE "bookings" ADD COLUMN IF NOT EXISTS "isBillingWaived" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "expenses"
  ADD COLUMN IF NOT EXISTS "chargeExpenseId" TEXT,
  ADD COLUMN IF NOT EXISTS "isTransactionCharge" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "maintenanceRequestId" TEXT;
ALTER TABLE "income"
  ADD COLUMN IF NOT EXISTS "bookingId" TEXT,
  ALTER COLUMN "recordedById" DROP NOT NULL;

-- Tables
CREATE TABLE IF NOT EXISTS "site_settings" (
    "key" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "site_settings_pkey" PRIMARY KEY ("key")
);
CREATE TABLE IF NOT EXISTS "report_subscriptions" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "frequency" TEXT NOT NULL,
    "reports" TEXT[],
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "report_subscriptions_pkey" PRIMARY KEY ("id")
);

-- Indexes
CREATE INDEX IF NOT EXISTS "report_subscriptions_frequency_isActive_idx" ON "report_subscriptions"("frequency", "isActive");
CREATE UNIQUE INDEX IF NOT EXISTS "expenses_maintenanceRequestId_key" ON "expenses"("maintenanceRequestId");
CREATE UNIQUE INDEX IF NOT EXISTS "expenses_chargeExpenseId_key" ON "expenses"("chargeExpenseId");
CREATE UNIQUE INDEX IF NOT EXISTS "income_bookingId_key" ON "income"("bookingId");

-- Foreign keys: replace one only when it is missing or has another delete rule
-- ('n' = SET NULL, 'c' = CASCADE), so matching databases take no table locks.
DO $$
DECLARE
  fk RECORD;
BEGIN
  FOR fk IN
    SELECT * FROM (VALUES
      ('expenses', 'expenses_maintenanceRequestId_fkey', 'maintenanceRequestId', 'maintenance_requests', 'n', 'SET NULL'),
      ('expenses', 'expenses_chargeExpenseId_fkey', 'chargeExpenseId', 'expenses', 'n', 'SET NULL'),
      ('income', 'income_bookingId_fkey', 'bookingId', 'bookings', 'n', 'SET NULL'),
      ('income', 'income_recordedById_fkey', 'recordedById', 'users', 'n', 'SET NULL'),
      ('ceremony_venue_configs', 'ceremony_venue_configs_facilityId_fkey', 'facilityId', 'facilities', 'c', 'CASCADE')
    ) AS t(tbl, name, col, ref, rule, action)
  LOOP
    IF NOT EXISTS (
      SELECT 1 FROM pg_constraint
      WHERE conname = fk.name AND conrelid = to_regclass(quote_ident(fk.tbl)) AND confdeltype::text = fk.rule
    ) THEN
      EXECUTE format('ALTER TABLE %I DROP CONSTRAINT IF EXISTS %I', fk.tbl, fk.name);
      EXECUTE format(
        'ALTER TABLE %I ADD CONSTRAINT %I FOREIGN KEY (%I) REFERENCES %I("id") ON DELETE %s ON UPDATE CASCADE',
        fk.tbl, fk.name, fk.col, fk.ref, fk.action
      );
    END IF;
  END LOOP;
END $$;

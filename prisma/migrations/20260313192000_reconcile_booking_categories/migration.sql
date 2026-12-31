-- Reconcile schema that was originally applied outside the migration history.
--
-- booking_categories, the ceremony slot tables and the BookingCategory
-- enum-to-text conversion were made directly on the live database, so the next
-- migration (20260313193000_category_first_hard_cut) failed on any new one.
--
-- Databases that already have booking_categories have been through that change:
-- the guard makes this whole migration a no-op there.
DO $$
BEGIN
  IF to_regclass('booking_categories') IS NOT NULL THEN
    RETURN;
  END IF;

  CREATE TABLE "booking_categories" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "isCeremony" BOOLEAN NOT NULL DEFAULT false,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "booking_categories_pkey" PRIMARY KEY ("id")
  );
  CREATE UNIQUE INDEX "booking_categories_name_key" ON "booking_categories"("name");
  CREATE UNIQUE INDEX "booking_categories_slug_key" ON "booking_categories"("slug");
  CREATE INDEX "booking_categories_isActive_sortOrder_idx" ON "booking_categories"("isActive", "sortOrder");

  -- Read by the hard cut's backfill, dropped by 20260313224500.
  CREATE TABLE "ceremony_time_slots" (
    "id" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    CONSTRAINT "ceremony_time_slots_pkey" PRIMARY KEY ("id")
  );

  -- Categories became free-form slugs.
  ALTER TABLE "bookings" ALTER COLUMN "category" DROP DEFAULT;
  ALTER TABLE "bookings" ALTER COLUMN "category" TYPE TEXT USING "category"::TEXT;
  ALTER TABLE "bookings" ALTER COLUMN "category" SET DEFAULT 'OTHER';
  ALTER TABLE "facility_pricing" ALTER COLUMN "category" TYPE TEXT USING "category"::TEXT;
  ALTER TABLE "facility_time_slots" ALTER COLUMN "category" TYPE TEXT USING "category"::TEXT;
  DROP TYPE "BookingCategory";
END $$;

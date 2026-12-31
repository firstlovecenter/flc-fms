-- AlterTable
ALTER TABLE "bookings" ADD COLUMN     "corporateDetails" JSONB;

-- The Corporate category. No venue is offered to companies until staff set its
-- price in the admin portal.
INSERT INTO "booking_categories" ("id", "name", "slug", "isActive", "sortOrder", "createdAt", "updatedAt")
VALUES ('category_corporate', 'Corporate', 'CORPORATE', true, 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
ON CONFLICT DO NOTHING;

-- CreateEnum
CREATE TYPE "HandoverType" AS ENUM ('PICKUP', 'RETURN');

-- CreateEnum
CREATE TYPE "HandoverCondition" AS ENUM ('GOOD', 'DAMAGED', 'INCOMPLETE');

-- CreateEnum
CREATE TYPE "ItemPickupStatus" AS ENUM ('PICKED_UP', 'RETURN_SUBMITTED', 'RETURNED', 'RETURN_ISSUE');

-- AlterTable
ALTER TABLE "bookings" ADD COLUMN     "contactPhone" TEXT,
ADD COLUMN     "itemStatus" "ItemPickupStatus",
ADD COLUMN     "pickedUpAt" TIMESTAMP(3),
ADD COLUMN     "pickupOpensAt" TIMESTAMP(3),
ADD COLUMN     "returnDueAt" TIMESTAMP(3),
ADD COLUMN     "returnReminderSentAt" TIMESTAMP(3),
ADD COLUMN     "returnedAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "bookable_items" ADD COLUMN     "isPublic" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "storeroomId" TEXT;

-- CreateTable
CREATE TABLE "storerooms" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "qrToken" TEXT NOT NULL,
    "accessCode" TEXT,
    "pickupLeadMinutes" INTEGER NOT NULL DEFAULT 60,
    "returnGraceMinutes" INTEGER NOT NULL DEFAULT 120,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "storerooms_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "item_handovers" (
    "id" TEXT NOT NULL,
    "bookingId" TEXT NOT NULL,
    "storeroomId" TEXT NOT NULL,
    "type" "HandoverType" NOT NULL,
    "name" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "remarks" TEXT,
    "photos" TEXT[],
    "reportedIssue" BOOLEAN NOT NULL DEFAULT false,
    "codeSentAt" TIMESTAMP(3),
    "verifiedById" TEXT,
    "verifiedAt" TIMESTAMP(3),
    "verifiedNote" TEXT,
    "staffIssue" BOOLEAN NOT NULL DEFAULT false,
    "resolvedById" TEXT,
    "resolvedAt" TIMESTAMP(3),
    "resolvedNote" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "item_handovers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "item_handover_lines" (
    "id" TEXT NOT NULL,
    "handoverId" TEXT NOT NULL,
    "itemId" TEXT NOT NULL,
    "expectedQuantity" INTEGER NOT NULL,
    "quantity" INTEGER NOT NULL,
    "condition" "HandoverCondition" NOT NULL,
    "staffCondition" "HandoverCondition",

    CONSTRAINT "item_handover_lines_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "storerooms_qrToken_key" ON "storerooms"("qrToken");

-- CreateIndex
CREATE INDEX "item_handovers_storeroomId_createdAt_idx" ON "item_handovers"("storeroomId", "createdAt");

-- CreateIndex
CREATE INDEX "item_handovers_type_verifiedAt_idx" ON "item_handovers"("type", "verifiedAt");

-- CreateIndex
CREATE UNIQUE INDEX "item_handovers_bookingId_storeroomId_type_key" ON "item_handovers"("bookingId", "storeroomId", "type");

-- CreateIndex
CREATE INDEX "item_handover_lines_handoverId_idx" ON "item_handover_lines"("handoverId");

-- CreateIndex
CREATE INDEX "item_handover_lines_itemId_idx" ON "item_handover_lines"("itemId");

-- CreateIndex
CREATE INDEX "bookings_itemStatus_idx" ON "bookings"("itemStatus");

-- CreateIndex
CREATE INDEX "bookable_items_storeroomId_idx" ON "bookable_items"("storeroomId");

-- AddForeignKey
ALTER TABLE "bookable_items" ADD CONSTRAINT "bookable_items_storeroomId_fkey" FOREIGN KEY ("storeroomId") REFERENCES "storerooms"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "item_handovers" ADD CONSTRAINT "item_handovers_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "bookings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "item_handovers" ADD CONSTRAINT "item_handovers_storeroomId_fkey" FOREIGN KEY ("storeroomId") REFERENCES "storerooms"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "item_handovers" ADD CONSTRAINT "item_handovers_verifiedById_fkey" FOREIGN KEY ("verifiedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "item_handovers" ADD CONSTRAINT "item_handovers_resolvedById_fkey" FOREIGN KEY ("resolvedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "item_handover_lines" ADD CONSTRAINT "item_handover_lines_handoverId_fkey" FOREIGN KEY ("handoverId") REFERENCES "item_handovers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "item_handover_lines" ADD CONSTRAINT "item_handover_lines_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "bookable_items"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


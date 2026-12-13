import { requirePerm } from "@/lib/auth/guards";
import { prisma } from "@/lib/db/prisma";
import PageHeader from "@/components/layout/PageHeader";
import { Card } from "@/components/ui/card";
import StaffItemBookingForm from "@/components/bookings/StaffItemBookingForm";

export default async function NewItemBookingPage() {
  await requirePerm("bookings:create");

  const items = await prisma.bookableItem.findMany({
    where: { isActive: true },
    select: { id: true, name: true, unit: true, quantity: true, isPublic: true, storeroom: { select: { name: true } } },
    orderBy: [{ storeroom: { name: "asc" } }, { sortOrder: "asc" }, { name: "asc" }],
  });

  return (
    <div className="space-y-5">
      <PageHeader
        back={{ href: "/bookings", label: "Bookings" }}
        title="Book items"
        description="Book storeroom items for a department. The person collecting gets an SMS and uses the QR code on the storeroom door."
        className="mb-0"
      />
      <Card className="max-w-3xl p-6">
        <StaffItemBookingForm
          items={items.map((i) => ({
            id: i.id, name: i.name, unit: i.unit, stock: i.quantity, staffOnly: !i.isPublic, storeroom: i.storeroom?.name ?? null,
          }))}
        />
      </Card>
    </div>
  );
}

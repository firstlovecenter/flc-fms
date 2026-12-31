import PageHeader from "@/components/layout/PageHeader";
import { notFound } from "next/navigation";
import { requirePerm } from "@/lib/auth/guards";
import { prisma } from "@/lib/db/prisma";
import FacilityForm from "@/components/facilities/FacilityForm";
import { isCorporateCategory } from "@/lib/corporate";
import { getBookingCategories } from "@/actions/category.actions";

export default async function EditFacilityPage(props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  await requirePerm("facilities:manage");
  const categories = await getBookingCategories(false);

  const facility = await prisma.facility.findFirst({
    where: { id: params.id },
    include: {
      pricing: {
        select: {
          category: true,
          price: true,
          freeDays: true,
          description: true,
          isActive: true,
        },
      },
    },
  });
  if (!facility) notFound();

  const pricing = facility.pricing.map((p) => ({
    category: p.category,
    price: Number(p.price),
    freeDays: p.freeDays,
    description: p.description,
    isActive: p.isActive,
  }));

  return (
    <div className="page-narrow space-y-6">
      <PageHeader
        back={{ href: `/facilities/${facility.id}`, label: "Facility" }}
        title="Edit facility"
        description={facility.name}
      />
      <FacilityForm
        facility={{ ...facility, acUsageFee: Number(facility.acUsageFee), pricing }}
        categories={categories.filter((c) => !isCorporateCategory(c.slug)).map((c) => ({ slug: c.slug, name: c.name }))}
      />
    </div>
  );
}

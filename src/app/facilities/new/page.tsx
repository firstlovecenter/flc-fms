import PageHeader from "@/components/layout/PageHeader";
import { requirePerm } from "@/lib/auth/guards";
import FacilityForm from "@/components/facilities/FacilityForm";
import { isCorporateCategory } from "@/lib/corporate";
import { getBookingCategories } from "@/actions/category.actions";

export default async function NewFacilityPage() {
  await requirePerm("facilities:manage");
  const categories = await getBookingCategories(false);
  return (
    <div className="page-narrow space-y-6">
      <PageHeader
        back={{ href: "/facilities", label: "Facilities" }}
        title="Add facility"
        description="Create a new bookable facility for this campus."
      />
      <FacilityForm categories={categories.filter((c) => !isCorporateCategory(c.slug)).map((c) => ({ slug: c.slug, name: c.name }))} />
    </div>
  );
}

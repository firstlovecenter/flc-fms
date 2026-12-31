import PageHeader from "@/components/layout/PageHeader";
import { requireRole } from "@/lib/auth/guards";
import { getBookingCategories } from "@/actions/category.actions";
import CategoryManager from "@/components/facilities/CategoryManager";

export default async function CategoriesPage() {
  await requireRole("SUPER_ADMIN");
  const categories = await getBookingCategories(false);

  return (
    <div className="page-narrow space-y-6">
      <PageHeader
        back={{ href: "/facilities", label: "Facilities" }}
        title="Booking categories"
        description="Manage the categories used when a facility is created or edited."
      />
      <CategoryManager initialCategories={categories} />
    </div>
  );
}

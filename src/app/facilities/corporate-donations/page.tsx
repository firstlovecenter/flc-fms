import PageHeader from "@/components/layout/PageHeader";
import CorporatePriceList from "@/components/facilities/CorporatePriceList";
import { getCorporatePriceList } from "@/actions/corporate.actions";
import { requirePerm } from "@/lib/auth/guards";
import { isCorporateBookingOpen } from "@/lib/corporate-venues";

export default async function CorporatePricesPage() {
  await requirePerm("facilities:manage");
  const [venues, open] = await Promise.all([getCorporatePriceList(), isCorporateBookingOpen()]);

  return (
    <div className="page-narrow-lg space-y-6">
      <PageHeader
        back={{ href: "/facilities", label: "Facilities" }}
        title="Corporate donations"
        description="The donation companies and other organisations make for one time slot at each venue, air conditioning included. Changes show on the public site as soon as you save."
      />
      {!open && (
        <p className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
          Corporate bookings are switched off. A Super Admin can turn on the Corporate category under Facilities, Categories.
        </p>
      )}
      <CorporatePriceList venues={venues} />
    </div>
  );
}

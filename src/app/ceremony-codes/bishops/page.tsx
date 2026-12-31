import PageHeader from "@/components/layout/PageHeader";
import { requirePerm } from "@/lib/auth/guards";
import { getBishops } from "@/actions/bishop.actions";
import BishopManager from "@/components/ceremony/BishopManager";

export const metadata = { title: "Bishops" };

export default async function BishopsPage() {
  await requirePerm("ceremony:manage");
  const bishops = await getBishops(true);

  return (
    <div className="page-narrow space-y-6">
      <PageHeader
        back={{ href: "/ceremony-codes", label: "Ceremony codes" }}
        title="Bishops"
        description="Manage the bishops people can choose on the wedding and naming ceremony booking forms."
      />
      <BishopManager initialBishops={bishops} />
    </div>
  );
}

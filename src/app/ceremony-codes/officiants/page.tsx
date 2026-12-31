import PageHeader from "@/components/layout/PageHeader";
import { requirePerm } from "@/lib/auth/guards";
import { getBishops } from "@/actions/bishop.actions";
import BishopManager from "@/components/ceremony/BishopManager";

export const metadata = { title: "Officiants" };

export default async function BishopsPage() {
  await requirePerm("ceremony:manage");
  const bishops = await getBishops(true);

  return (
    <div className="page-narrow space-y-6">
      <PageHeader
        back={{ href: "/ceremony-codes", label: "Ceremony codes" }}
        title="Officiants"
        description="Manage the officiants people can choose on the wedding and baby naming ceremony booking forms."
      />
      <BishopManager initialBishops={bishops} />
    </div>
  );
}

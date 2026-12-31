import PageHeader from "@/components/layout/PageHeader";
import { requirePerm } from "@/lib/auth/guards";
import { getAllAccountBalances } from "@/lib/finance";
import SavingsDepositForm from "@/components/savings/SavingsDepositForm";

export default async function SavingsDepositPage() {
  await requirePerm("finance:savings");
  const accounts = await getAllAccountBalances();
  return (
    <div className="page-narrow space-y-6">
      <PageHeader
        back={{ href: "/transactions", label: "Transactions" }}
        title="Transfer to savings"
        description="Move money from any account into savings."
      />
      <SavingsDepositForm accounts={accounts} />
    </div>
  );
}

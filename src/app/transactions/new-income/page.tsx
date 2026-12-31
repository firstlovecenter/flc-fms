import PageHeader from "@/components/layout/PageHeader";
import { requirePerm } from "@/lib/auth/guards";
import { getActiveAccounts } from "@/actions/account.actions";
import IncomeForm from "@/components/expenses/IncomeForm";

export default async function NewIncomePage() {
  await requirePerm("finance:record_income");
  const accounts = await getActiveAccounts();
  return (
    <div className="page-narrow space-y-6">
      <PageHeader
        back={{ href: "/transactions?tab=income", label: "Transactions" }}
        title="Record income"
        description="Log a new income entry."
      />
      <IncomeForm accounts={accounts} />
    </div>
  );
}

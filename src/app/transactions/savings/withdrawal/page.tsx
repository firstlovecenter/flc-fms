import PageHeader from "@/components/layout/PageHeader";
import { requirePerm } from "@/lib/auth/guards";
import { getNetSavings } from "@/lib/finance";
import { getActiveAccounts } from "@/actions/account.actions";
import SavingsWithdrawalForm from "@/components/savings/SavingsWithdrawalForm";

export default async function SavingsWithdrawalPage() {
  await requirePerm("finance:savings");
  const [savingsBalance, accounts] = await Promise.all([
    getNetSavings(),
    getActiveAccounts(),
  ]);
  return (
    <div className="page-narrow space-y-6">
      <PageHeader
        back={{ href: "/transactions", label: "Transactions" }}
        title="Withdraw from savings"
        description="Move money from savings back into an account."
      />
      <SavingsWithdrawalForm savingsBalance={savingsBalance} accounts={accounts} />
    </div>
  );
}

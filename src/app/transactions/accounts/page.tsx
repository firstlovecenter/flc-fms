import PageHeader from "@/components/layout/PageHeader";
import { requirePerm } from "@/lib/auth/guards";
import { getAccounts } from "@/actions/account.actions";
import { getAllAccountBalances } from "@/lib/finance";
import AccountManager from "@/components/accounts/AccountManager";

export const metadata = { title: "Accounts" };

export default async function AccountsPage() {
  await requirePerm("finance:manage_accounts");
  const [accounts, balances] = await Promise.all([
    getAccounts(),
    getAllAccountBalances(true),
  ]);
  const balanceById = new Map(balances.map((b) => [b.id, b.balance]));
  const accountsWithBalance = accounts.map((a) => ({ ...a, balance: balanceById.get(a.id) ?? 0 }));

  return (
    <div className="page-narrow space-y-6">
      <PageHeader
        back={{ href: "/transactions", label: "Transactions" }}
        title="Accounts"
        description="Your money accounts. Each keeps its own balance and can be chosen when approving an expense, recording income or moving savings."
      />
      <AccountManager initialAccounts={accountsWithBalance} />
    </div>
  );
}

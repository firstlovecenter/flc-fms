import PageHeader from "@/components/layout/PageHeader";
import { notFound } from "next/navigation";
import { requirePerm } from "@/lib/auth/guards";
import { prisma } from "@/lib/db/prisma";
import { isTransactionLocked } from "@/lib/transaction-lock";
import { getActiveAccounts } from "@/actions/account.actions";
import IncomeEditForm from "@/components/expenses/IncomeEditForm";

export default async function EditIncomePage(props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  await requirePerm("finance:record_income");

  const income = await prisma.income.findUnique({
    where: { id: params.id },
    select: {
      id: true,
      title: true,
      narration: true,
      amount: true,
      category: true,
      source: true,
      accountId: true,
      receivedAt: true,
      createdAt: true,
    },
  });

  const accounts = await getActiveAccounts(income?.accountId ?? undefined);

  if (!income) notFound();

  if (isTransactionLocked(income.createdAt)) {
    return (
      <div className="page-narrow space-y-6">
        <PageHeader back={{ href: "/transactions?tab=income", label: "Transactions" }} title="Edit income" />
        <p className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg p-3">
          This transaction is locked because it is older than one week.
        </p>
      </div>
    );
  }

  return (
    <div className="page-narrow space-y-6">
      <PageHeader
        back={{ href: "/transactions?tab=income", label: "Transactions" }}
        title="Edit income"
        description="Update the selected income record."
      />
      <IncomeEditForm
        income={{
          ...income,
          amount: Number(income.amount),
        }}
        accounts={accounts}
      />
    </div>
  );
}

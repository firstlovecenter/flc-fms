import PageHeader from "@/components/layout/PageHeader";
import Link from "next/link";
import { AlertTriangle } from "lucide-react";
import { requirePerm } from "@/lib/auth/guards";
import { getBlockingReceiptExpense } from "@/lib/receipt-policy";
import { formatCurrency, formatDateTime } from "@/lib/utils";
import ExpenseForm from "@/components/expenses/ExpenseForm";

export default async function NewExpensePage() {
  const session = await requirePerm("finance:submit_expense");
  const blocking = await getBlockingReceiptExpense(session.sub);

  return (
    <div className="page-narrow space-y-6">
      <PageHeader
        back={{ href: "/transactions?tab=expenses", label: "Transactions" }}
        title="Submit expense request"
        description="Facility managers can approve your request."
      />

      {blocking ? (
        <div className="bg-red-50 border border-red-200 rounded-xl p-4 flex gap-3">
          <AlertTriangle size={18} className="text-red-700 shrink-0 mt-0.5" />
          <div className="text-sm text-red-700 space-y-2">
            <p className="font-semibold">You can&apos;t submit a new expense request yet.</p>
            <p>
              Your approved expense &ldquo;{blocking.title}&rdquo; ({formatCurrency(Number(blocking.amount))}, approved{" "}
              {blocking.approvedAt ? formatDateTime(blocking.approvedAt) : ""}) has been outstanding without a receipt
              for more than 24 hours. Upload its receipt before you can submit another request.
            </p>
            <Link href={`/transactions/expenses/${blocking.id}/edit`} className="inline-block font-medium underline">
              Upload receipt now →
            </Link>
          </div>
        </div>
      ) : (
        <ExpenseForm />
      )}
    </div>
  );
}

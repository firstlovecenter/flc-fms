"use client";

import { useState, useEffect } from "react";
import { Check, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { approveExpense, rejectExpense } from "@/actions/expense.actions";
import { getActiveAccounts } from "@/actions/account.actions";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";

export default function ExpenseActions({
  expenseId,
  isLocked,
}: {
  expenseId: string;
  isLocked: boolean;
}) {
  const router = useRouter();
  const [mode, setMode] = useState<null | "approve" | "reject">(null);
  const [reason, setReason] = useState("");
  const [chargeAmount, setChargeAmount] = useState("");
  const [accountId, setAccountId] = useState("");
  const [accounts, setAccounts] = useState<{ id: string; name: string }[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (mode === "approve" && accounts.length === 0) {
      getActiveAccounts().then(setAccounts);
    }
  }, [mode, accounts.length]);

  if (isLocked) {
    return <span className="text-xs text-[var(--muted-foreground)]">Locked</span>;
  }

  async function handleApprove() {
    if (!accountId) { setError("Select which account this expense is being paid from."); return; }
    setLoading(true);
    setError(null);
    try {
      const result = await approveExpense(expenseId, parseFloat(chargeAmount) || 0, accountId);
      if (result && "error" in result && result.error) {
        setError(result.error);
      } else if (result && "success" in result) {
        router.refresh();
        setMode(null);
        setChargeAmount("");
        setAccountId("");
      } else {
        setError("Approval failed. Please try again.");
      }
    } catch {
      setError("Approval failed unexpectedly. Please refresh and try again.");
    } finally {
      setLoading(false);
    }
  }

  async function handleReject() {
    if (!reason.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const result = await rejectExpense(expenseId, reason);
      if (result && "error" in result && result.error) {
        setError(result.error);
      } else if (result && "success" in result) {
        router.refresh();
        setMode(null);
        setReason("");
      } else {
        setError("Rejection failed. Please try again.");
      }
    } catch {
      setError("Rejection failed unexpectedly. Please refresh and try again.");
    } finally {
      setLoading(false);
    }
  }

  if (mode === "approve") {
    return (
      <div className="flex flex-col gap-1">
        {error && (
          <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded px-2 py-1">
            {error}
          </p>
        )}
        <div className="flex items-center gap-1 flex-wrap">
          <NativeSelect
            value={accountId}
            onChange={(e) => setAccountId(e.target.value)}
            size="sm"
            className="text-xs w-36"
            autoFocus
          >
            <NativeSelectOption value="">Pay from…</NativeSelectOption>
            {accounts.map((a) => (
              <NativeSelectOption key={a.id} value={a.id}>{a.name}</NativeSelectOption>
            ))}
          </NativeSelect>
          <Input
            type="number"
            min="0"
            step="0.01"
            value={chargeAmount}
            onChange={(e) => setChargeAmount(e.target.value)}
            placeholder="Charge (GH₵)…"
            className="text-xs py-1 w-28 min-h-8"
          />
          <button
            type="button"
            onClick={handleApprove}
            disabled={loading}
            className="p-1.5 rounded bg-emerald-50 text-emerald-700 hover:bg-emerald-100 disabled:opacity-50"
            title="Confirm approval"
          >
            <Check size={12} />
          </button>
          <button
            type="button"
            onClick={() => { setMode(null); setChargeAmount(""); setAccountId(""); setError(null); }}
            className="p-1.5 rounded bg-muted text-[var(--muted-foreground)] hover:bg-muted"
            title="Cancel"
          >
            <X size={12} />
          </button>
        </div>
      </div>
    );
  }

  if (mode === "reject") {
    return (
      <div className="flex flex-col gap-1">
        {error && (
          <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded px-2 py-1">
            {error}
          </p>
        )}
        <div className="flex items-center gap-1">
          <Input
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Reason…"
            className="text-xs py-1 w-32 min-h-8"
            autoFocus
          />
          <button type="button" onClick={handleReject} disabled={!reason.trim() || loading}
            className="p-1.5 rounded bg-red-50 text-red-700 hover:bg-red-100 disabled:opacity-50">
            <Check size={12} />
          </button>
          <button type="button" onClick={() => { setMode(null); setError(null); }}
            className="p-1.5 rounded bg-muted text-[var(--muted-foreground)] hover:bg-muted">
            <X size={12} />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-1">
      {error && (
        <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded px-2 py-1">
          {error}
        </p>
      )}
      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={() => { setError(null); setMode("approve"); }}
          disabled={loading}
          className="p-1.5 rounded bg-emerald-50 text-emerald-700 hover:bg-emerald-100 disabled:opacity-50 text-xs font-medium px-2"
          title="Approve"
        >
          Approve
        </button>
        <button
          type="button"
          onClick={() => { setError(null); setMode("reject"); }}
          className="p-1.5 rounded bg-red-50 text-red-700 hover:bg-red-100 text-xs font-medium px-2"
          title="Reject"
        >
          Reject
        </button>
      </div>
    </div>
  );
}

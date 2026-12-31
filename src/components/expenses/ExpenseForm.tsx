"use client";

import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useState } from "react";
import { submitExpense } from "@/actions/expense.actions";
import { useOfflineQueue } from "@/hooks/use-offline-queue";
import { WifiOff, Upload, Loader2, Link2, X } from "lucide-react";
import { uploadMedia } from "@/lib/upload-media";
import { Button } from "@/components/ui/button";
import { Input, inputStyles } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { Card } from "@/components/ui/card";

const schema = z.object({
  title:      z.string().min(2, "Title is required"),
  narration:  z.string().min(10, "Please provide a detailed narration (min 10 chars)"),
  amount:     z.coerce.number().positive("Amount must be positive"),
  category:   z.string().min(2, "Category is required"),
  receiptUrl: z.string().url().optional(),
  spentAt:    z.string().min(1, "Date is required"),
});

type FormData = z.infer<typeof schema>;

const CATEGORIES = [
  "Utilities",
  "ECG",
  "Sewage",
  "Rubbish",
  "Welding",
  "Painting",
  "Purchases",
  "Fuel",
  "Transport",
  "CAPENTRY",
  "Electricals",
  "Plumbing",
  "Constructions",
  "Other",
];

export default function ExpenseForm() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [savedOffline, setSavedOffline] = useState(false);
  const [receiptUrl, setReceiptUrl] = useState<string>("");
  const [uploadingReceipt, setUploadingReceipt] = useState(false);
  const [receiptError, setReceiptError] = useState<string | null>(null);
  const { isOnline, enqueue } = useOfflineQueue();

  const today = new Date().toISOString().split("T")[0];

  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: { spentAt: today },
  });

  async function onSubmit(data: FormData) {
    setError(null);
    setSavedOffline(false);

    // If offline, save to IndexedDB queue and show confirmation
    if (!isOnline) {
      await enqueue({
        type: "expense",
        label: `${data.category} — ${data.title}`,
        data: {
          title:     data.title,
          narration: data.narration,
          amount:    data.amount,
          category:  data.category,
          receiptUrl: receiptUrl || undefined,
          spentAt:   data.spentAt,
        },
      });
      setSavedOffline(true);
      setReceiptUrl("");
      reset();
      return;
    }

    const result = await submitExpense({
      title:      data.title,
      narration:  data.narration,
      amount:     data.amount,
      category:   data.category,
      receiptUrl: receiptUrl || undefined,
      spentAt:    new Date(data.spentAt),
    });

    if ("error" in result && result.error) {
      setError(result.error as string);
    } else {
      router.push("/transactions?tab=expenses");
      router.refresh();
    }
  }

  async function handleReceiptUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!isOnline) {
      setReceiptError("Go online to upload a receipt file.");
      return;
    }

    setReceiptError(null);
    setUploadingReceipt(true);
    try {
      const result = await uploadMedia(file, "receipt");
      setReceiptUrl(result.url);
    } catch (err) {
      setReceiptError(err instanceof Error ? err.message : "Receipt upload failed");
    } finally {
      setUploadingReceipt(false);
      e.target.value = "";
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} ><Card className="p-6 gap-5">
      {!isOnline && (
        <div className="flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-700">
          <WifiOff size={15} />
          <span>You&apos;re offline. Your request will be saved locally and submitted when you reconnect.</span>
        </div>
      )}

      {savedOffline && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-emerald-700 text-sm">
          Request saved offline. It will be submitted automatically when your connection is restored. You can also submit it from the banner at the top of the page.
        </div>
      )}

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-3 text-red-700 text-sm">{error}</div>
      )}

      <div>
        <Label htmlFor="expense-title">Title *</Label>
        <Input id="expense-title" {...register("title")} placeholder="e.g. Generator Fuel — October" />
        {errors.title && <p className="text-red-700 text-xs mt-1">{errors.title.message}</p>}
      </div>

      <div>
        <Label htmlFor="expense-narration">
          Narration * <span className="font-normal text-[var(--muted-foreground)]">(comprehensive description)</span>
        </Label>
        <Textarea
          id="expense-narration"
          {...register("narration")}
          rows={4}
          placeholder="Describe the expense in detail: what it's for, why it's needed, vendor name, date of purchase, etc."
        />
        {errors.narration && <p className="text-red-700 text-xs mt-1">{errors.narration.message}</p>}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <Label htmlFor="expense-amount">Amount (GH₵) *</Label>
          <Input id="expense-amount" {...register("amount")} type="text" inputMode="decimal" placeholder="0.00" />
          {errors.amount && <p className="text-red-700 text-xs mt-1">{errors.amount.message}</p>}
        </div>
        <div>
          <Label htmlFor="expense-category">Category *</Label>
          <select id="expense-category" {...register("category")} className={cn(inputStyles)}>
            <option value="">Select…</option>
            {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          {errors.category && <p className="text-red-700 text-xs mt-1">{errors.category.message}</p>}
        </div>
      </div>

      <div>
        <Label htmlFor="expense-spent-at">Date Spent *</Label>
        <Input id="expense-spent-at" {...register("spentAt")} type="date" max={today} />
        <p className="text-xs text-[var(--muted-foreground)] mt-1">You can pick a past date for expenses that were paid earlier.</p>
        {errors.spentAt && <p className="text-red-700 text-xs mt-1">{errors.spentAt.message}</p>}
      </div>

      <div>
        <Label>Receipt (optional)</Label>
        <div className="flex flex-wrap items-center gap-2">
          <label className="inline-flex items-center gap-2 text-sm px-3 py-2 rounded-lg border border-dashed border-[var(--border)] text-[var(--muted-foreground)] hover:border-[var(--foreground)] hover:text-[var(--foreground)] transition-colors cursor-pointer">
            {uploadingReceipt ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />}
            {uploadingReceipt ? "Uploading receipt..." : "Upload receipt file"}
            <input
              type="file"
              className="hidden"
              accept="image/jpeg,image/png,image/webp,application/pdf"
              onChange={handleReceiptUpload}
              disabled={uploadingReceipt}
            />
          </label>

          {receiptUrl && (
            <>
              <a
                href={receiptUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-xs text-[var(--foreground)] hover:underline"
              >
                <Link2 size={12} /> View uploaded receipt
              </a>
              <button
                type="button"
                onClick={() => setReceiptUrl("")}
                className="inline-flex items-center gap-1.5 text-xs text-red-700 hover:underline"
              >
                <X size={12} /> Remove
              </button>
            </>
          )}
        </div>
        {receiptError && <p className="text-red-700 text-xs mt-1">{receiptError}</p>}
        <p className="text-xs text-[var(--muted-foreground)] mt-1">Accepted formats: JPG, PNG, WEBP, PDF.</p>
      </div>

      <div className="flex flex-col-reverse sm:flex-row gap-3 pt-2">
        <Button type="submit" disabled={isSubmitting} className="w-full sm:w-auto">
          {isSubmitting
            ? isOnline ? "Submitting…" : "Saving offline…"
            : isOnline ? "Submit Request" : "Save Offline"}
        </Button>
        <Button type="button" variant="outline" onClick={() => router.back()} className="w-full sm:w-auto">Cancel</Button>
      </div>
    </Card></form>
  );
}

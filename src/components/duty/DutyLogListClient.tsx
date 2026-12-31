"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useTransition } from "react";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { deleteDutyLog } from "@/actions/duty.actions";
import { DUTY_STATUS_LABELS, formatDutyDate } from "@/lib/duty/format";
import type { SerializedDutyLog } from "./types";

import { Card } from "@/components/ui/card";

const STATUS_STYLES: Record<string, string> = {
  ACTIVE:
    "bg-amber-50 text-amber-700 ",
  COMPLETED:
    "bg-blue-50 text-blue-700 ",
  SIGNED_OFF:
    "bg-emerald-50 text-emerald-700 ",
};

export default function DutyLogListClient({
  logs,
  selectedDate,
  canManage,
}: {
  logs: SerializedDutyLog[];
  selectedDate: string;
  canManage: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function handleDelete(id: string, name: string) {
    if (!window.confirm(`Delete duty log for ${name}?`)) return;
    startTransition(async () => {
      const res = await deleteDutyLog(id);
      if (!res.success) {
        toast.error(res.error ?? "Could not delete");
        return;
      }
      toast.success("Duty log deleted");
      router.refresh();
    });
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <form method="get" className="flex items-center gap-2">
          <Label htmlFor="date" className="shrink-0 text-sm text-[var(--muted-foreground)]">
            Date
          </Label>
          <Input
            id="date"
            name="date"
            type="date"
            defaultValue={selectedDate}
            onChange={(e) => {
              const params = new URLSearchParams();
              params.set("date", e.target.value);
              router.push(`/duty?${params.toString()}`);
            }}
          />
        </form>
      </div>

      {logs.length === 0 ? (
        <Card className="p-10 text-center text-[var(--muted-foreground)]">
          <p>
            {canManage
              ? `No duty logs for ${formatDutyDate(new Date(selectedDate))}.`
              : `You have no duties assigned for ${formatDutyDate(new Date(selectedDate))}.`}
          </p>
          {canManage && (
            <p className="mt-3 text-sm">
              Use <span className="text-[var(--foreground)] font-medium">Assign duty</span> in
              the header to create one.
            </p>
          )}
        </Card>
      ) : (
        <Card className="overflow-hidden p-0 gap-0">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b bg-neutral-50">
                <th className="whitespace-nowrap px-5 py-3 text-left text-xs font-medium text-neutral-500">Form</th>
                {canManage && (
                  <th className="whitespace-nowrap px-5 py-3 text-left text-xs font-medium text-neutral-500">Assigned to</th>
                )}
                <th className="whitespace-nowrap px-5 py-3 text-left text-xs font-medium text-neutral-500">Progress</th>
                <th className="whitespace-nowrap px-5 py-3 text-left text-xs font-medium text-neutral-500">Status</th>
                <th className="whitespace-nowrap px-5 py-3 text-left text-xs font-medium text-neutral-500" />
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {logs.map((log) => {
                const done = log.items.filter((i) => i.isDone).length;
                const total = log.items.length;
                return (
                  <tr key={log.id} className="transition-colors hover:bg-neutral-50">
                    <td className="px-5 py-3 font-medium text-[var(--foreground)]">
                      <Link href={`/duty/${log.id}`} className="hover:text-[var(--brand)]">
                        {log.template.name}
                      </Link>
                    </td>
                    {canManage && (
                      <td className="px-5 py-3">{log.assignedTo.name}</td>
                    )}
                    <td className="px-5 py-3 text-[var(--muted-foreground)]">
                      {done}/{total} tasks
                    </td>
                    <td className="px-5 py-3">
                      <span
                        className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${
                          STATUS_STYLES[log.status] ?? ""
                        }`}
                      >
                        {DUTY_STATUS_LABELS[log.status] ?? log.status}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <Link
                          href={`/duty/${log.id}`}
                          className="text-[var(--brand)] hover:underline text-xs"
                        >
                          Open
                        </Link>
                        {canManage && log.status !== "SIGNED_OFF" && (
                          <Link
                            href={`/duty/${log.id}/edit`}
                            className="text-[var(--muted-foreground)] hover:text-[var(--foreground)] text-xs"
                          >
                            Edit
                          </Link>
                        )}
                        {canManage && (
                          <button
                            type="button"
                            disabled={pending}
                            onClick={() => handleDelete(log.id, log.assignedTo.name)}
                            className="text-red-700 hover:text-red-700 p-1"
                            title="Delete"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Card>
      )}
    </div>
  );
}

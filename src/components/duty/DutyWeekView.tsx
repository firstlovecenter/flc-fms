import { addDays, format, isSameDay } from "date-fns";
import type { SerializedDutyLog } from "./types";

import { Card } from "@/components/ui/card";

const STATUS_COLORS: Record<string, string> = {
  ACTIVE:
    "bg-amber-50 text-amber-700 border-amber-200 ",
  COMPLETED:
    "bg-blue-50 text-blue-700 border-blue-200 ",
  SIGNED_OFF:
    "bg-emerald-50 text-emerald-700 border-emerald-200 ",
};

export default function DutyWeekView({
  logs,
  weekStartIso,
}: {
  logs: SerializedDutyLog[];
  weekStartIso: string;
}) {
  const weekStart = new Date(weekStartIso);
  const days = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7 gap-3 min-h-[60vh]">
      {days.map((day) => {
        const dayLogs = logs.filter((log) =>
          isSameDay(new Date(log.date), day),
        );
        const isToday = isSameDay(day, new Date());

        return (
          <div
            key={day.toISOString()}
            className={`rounded-xl border flex flex-col min-h-[200px] ${
              isToday
                ? "border-[var(--brand)] bg-[var(--brand-pale)] "
                : "border-[var(--border)] bg-[var(--accent)]"
            }`}
          >
            <div
              className={`px-3 py-2.5 border-b ${
                isToday ? "border-[var(--brand)]/40" : "border-[var(--border)]"
              }`}
            >
              <p className="text-xs font-semibold uppercase tracking-wide text-[var(--muted-foreground)]">
                {format(day, "EEE")}
              </p>
              <p className="text-lg font-bold text-[var(--foreground)]">
                {format(day, "d MMM")}
              </p>
            </div>

            <div className="flex-1 p-2 space-y-2 overflow-y-auto max-h-[70vh]">
              {dayLogs.length === 0 ? (
                <p className="text-xs text-[var(--muted-foreground)] text-center py-6 px-1">
                  No duties
                </p>
              ) : (
                dayLogs.map((log) => {
                  const done = log.items.filter((i) => i.isDone).length;
                  const total = log.items.length;
                  return (
                    <Card key={log.id} className="p-2.5 shadow-sm">
                      <p className="text-xs font-semibold leading-snug line-clamp-2 text-[var(--foreground)]">
                        {log.template.name}
                      </p>
                      <p className="text-xs text-[var(--muted-foreground)] mt-1 truncate">
                        {log.assignedTo.name}
                      </p>
                      <div className="flex items-center justify-between gap-1 mt-2">
                        <span className="text-[10px] text-[var(--muted-foreground)]">
                          {done}/{total} tasks
                        </span>
                        <span
                          className={`text-[10px] px-1.5 py-0.5 rounded border font-medium ${
                            STATUS_COLORS[log.status] ?? ""
                          }`}
                        >
                          {log.status === "SIGNED_OFF"
                            ? "Done"
                            : log.status === "COMPLETED"
                              ? "Complete"
                              : "Active"}
                        </span>
                      </div>
                    </Card>
                  );
                })
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

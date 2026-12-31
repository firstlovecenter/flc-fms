"use client";

import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from "recharts";
import { buttonVariants } from "@/components/ui/button-variants";
import { cn } from "@/lib/utils";
import { Card } from "@/components/ui/card";

interface Props {
  data: {
    total: number;
    newInRange: number;
    verified: number;
    unverified: number;
    activeInRange: number;
    inactiveInRange: number;
    registrationsByMonth: { label: string; count: number }[];
  };
  downloadUrl: string;
}

export default function PatronsTab({ data, downloadUrl }: Props) {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
        {[
          { label: "Total Patrons",       value: data.total,           cls: "text-[var(--foreground)]" },
          { label: "New in Period",       value: data.newInRange,      cls: "text-blue-700" },
          { label: "Verified",            value: data.verified,        cls: "text-emerald-700" },
          { label: "Unverified",          value: data.unverified,      cls: "text-amber-700" },
          { label: "Active in Period",    value: data.activeInRange,   cls: "text-[var(--foreground)]" },
          { label: "Inactive in Period",  value: data.inactiveInRange, cls: "text-[var(--muted-foreground)]" },
        ].map(({ label, value, cls }) => (
          <Card key={label} className="p-4 border border-[var(--border)]">
            <p className="text-xs font-medium text-[var(--muted-foreground)]">{label}</p>
            <p className={`text-xl font-bold mt-1 ${cls}`}>{value}</p>
          </Card>
        ))}
      </div>

      {/* Registrations trend */}
      <Card className="p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-semibold text-[var(--foreground)]">New Registrations per Month</h3>
          <a href={downloadUrl} className={cn(buttonVariants({ variant: "outline", size: "sm" }))}>Download CSV</a>
        </div>
        {data.registrationsByMonth.length === 0 ? (
          <p className="text-sm text-[var(--muted-foreground)] text-center py-8">No registrations in this period.</p>
        ) : (
          <ResponsiveContainer width="100%" height={240}>
            <LineChart
              data={data.registrationsByMonth.map((m) => ({ month: m.label, Registrations: m.count }))}
              margin={{ left: 0, right: 16 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
              <XAxis dataKey="month" tick={{ fontSize: 11, fill: "#6b7280" }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 10, fill: "#6b7280" }} axisLine={false} tickLine={false} allowDecimals={false} />
              <Tooltip contentStyle={{ borderRadius: 8, fontSize: 12 }} />
              <Line
                type="monotone" dataKey="Registrations"
                stroke="#dc2626" strokeWidth={2}
                dot={{ fill: "#dc2626", r: 4 }}
                activeDot={{ r: 6 }}
              />
            </LineChart>
          </ResponsiveContainer>
        )}
      </Card>

      {/* Verified vs Unverified donut */}
      <Card className="p-6">
        <h3 className="font-semibold text-[var(--foreground)] mb-4">Verification Status</h3>
        <div className="flex items-center gap-8">
          <div className="flex items-center gap-3">
            <div className="w-3 h-3 rounded-full bg-emerald-600" />
            <span className="text-sm text-[var(--slate)]">Verified</span>
            <span className="font-medium text-[var(--foreground)]">{data.verified}</span>
            <span className="text-xs text-[var(--muted-foreground)]">
              ({data.total > 0 ? Math.round((data.verified / data.total) * 100) : 0}%)
            </span>
          </div>
          <div className="flex items-center gap-3">
            <div className="w-3 h-3 rounded-full bg-amber-600" />
            <span className="text-sm text-[var(--slate)]">Unverified</span>
            <span className="font-medium text-[var(--foreground)]">{data.unverified}</span>
            <span className="text-xs text-[var(--muted-foreground)]">
              ({data.total > 0 ? Math.round((data.unverified / data.total) * 100) : 0}%)
            </span>
          </div>
        </div>
        {/* Simple progress bar */}
        <div className="mt-3 h-3 bg-amber-100 rounded-full overflow-hidden">
          <div
            className="h-full bg-emerald-600 rounded-full"
            style={{ width: `${data.total > 0 ? (data.verified / data.total) * 100 : 0}%` }}
          />
        </div>
      </Card>
    </div>
  );
}

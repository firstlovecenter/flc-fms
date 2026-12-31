"use client";

import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell,
  PieChart, Pie,
} from "recharts";
import { buttonVariants } from "@/components/ui/button-variants";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { cn, formatCurrency } from "@/lib/utils";
import { Card } from "@/components/ui/card";

const STATUS_COLORS: Record<string, string> = {
  PENDING: "#f59e0b", ACTIVE: "#3b82f6", USED: "#22c55e", EXPIRED: "#ef4444",
};
const TYPE_COLORS = ["#dc2626", "#f8c022"];

interface Props {
  data: {
    total: number;
    pending: number;
    activated: number;
    used: number;
    expired: number;
    conversionRate: number;
    statusBreakdown: { status: string; count: number }[];
    typeBreakdown:   { type: string; count: number }[];
    revenueByVenue:  { facilityId: string; facilityName: string; totalPaid: number; count: number }[];
    totalRevenue: number;
  };
  downloadUrl: string;
}

export default function CeremonyTab({ data, downloadUrl }: Props) {
  const funnel = [
    { stage: "Requested", count: data.total },
    { stage: "Activated", count: data.activated },
    { stage: "Completed", count: data.used },
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
        {[
          { label: "Total Codes",      value: data.total,          cls: "text-[var(--foreground)]" },
          { label: "Pending",          value: data.pending,        cls: "text-amber-700" },
          { label: "Active",           value: data.activated,      cls: "text-blue-700" },
          { label: "Used / Booked",    value: data.used,           cls: "text-emerald-700" },
          { label: "Conversion Rate",  value: `${data.conversionRate}%`, cls: "text-[var(--foreground)]" },
          { label: "Donations Received", value: formatCurrency(data.totalRevenue), cls: "text-emerald-700" },
        ].map(({ label, value, cls }) => (
          <Card key={label} className="p-4 border border-[var(--border)]">
            <p className="text-xs font-medium text-[var(--muted-foreground)]">{label}</p>
            <p className={`text-xl font-bold mt-1 ${cls}`}>{value}</p>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Funnel */}
        <Card className="p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold text-[var(--foreground)]">Booking Funnel</h3>
            <a href={downloadUrl} className={cn(buttonVariants({ variant: "outline", size: "sm" }))}>Download CSV</a>
          </div>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={funnel}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
              <XAxis dataKey="stage" tick={{ fontSize: 12, fill: "#6b7280" }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 10, fill: "#6b7280" }} axisLine={false} tickLine={false} />
              <Tooltip contentStyle={{ borderRadius: 8, fontSize: 12 }} />
              <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                {funnel.map((_, i) => (
                  <Cell key={i} fill={["#dc2626", "#3b82f6", "#22c55e"][i]} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </Card>

        {/* Wedding vs Naming */}
        <Card className="p-6">
          <h3 className="font-semibold text-[var(--foreground)] mb-4">Weddings vs Baby Naming Ceremonies</h3>
          {data.typeBreakdown.length === 0 ? (
            <p className="text-sm text-[var(--muted-foreground)] text-center py-8">No data.</p>
          ) : (
            <ResponsiveContainer width="100%" height={200}>
              <PieChart>
                <Pie
                  data={data.typeBreakdown.map((t) => ({ name: t.type, value: t.count }))}
                  dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={50} outerRadius={80}
                  label={({ name, value }) => `${name}: ${value}`}
                >
                  {data.typeBreakdown.map((_, i) => <Cell key={i} fill={TYPE_COLORS[i % TYPE_COLORS.length]} />)}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          )}
        </Card>
      </div>

      {/* Status breakdown bars */}
      <Card className="p-6">
        <h3 className="font-semibold text-[var(--foreground)] mb-4">Code Status Breakdown</h3>
        <div className="space-y-3">
          {data.statusBreakdown.map((s) => (
            <div key={s.status} className="flex items-center gap-3">
              <StatusBadge status={s.status} size="xs" className="w-24 justify-center" />
              <div className="flex-1 bg-muted rounded-full h-2.5 overflow-hidden">
                <div
                  className="h-full rounded-full"
                  style={{
                    width: `${data.total ? (s.count / data.total) * 100 : 0}%`,
                    background: STATUS_COLORS[s.status] ?? "#6b7280",
                  }}
                />
              </div>
              <span className="text-sm font-semibold text-[var(--slate)] w-8 text-right">{s.count}</span>
            </div>
          ))}
        </div>
      </Card>

      {/* Donations by venue */}
      <Card className="p-6">
        <h3 className="font-semibold text-[var(--foreground)] mb-4">Donations by Venue</h3>
        {data.revenueByVenue.length === 0 ? (
          <p className="text-sm text-[var(--muted-foreground)] text-center py-8">No data.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[var(--border)]">
                  <th className="whitespace-nowrap px-5 py-3 text-left text-xs font-medium text-neutral-500">Venue</th>
                  <th className="whitespace-nowrap px-5 py-3 text-xs font-medium text-neutral-500 text-right">Codes</th>
                  <th className="whitespace-nowrap px-5 py-3 text-xs font-medium text-neutral-500 text-right">Donation</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {data.revenueByVenue.map((v) => (
                  <tr key={v.facilityId}>
                    <td className="px-2 py-2 text-[var(--foreground)] font-medium">{v.facilityName}</td>
                    <td className="px-2 py-2 text-right text-[var(--slate)]">{v.count}</td>
                    <td className="px-2 py-2 text-right font-semibold text-emerald-700">{formatCurrency(v.totalPaid)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}

"use client";

import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
  PieChart, Pie, Cell,
} from "recharts";
import { buttonVariants } from "@/components/ui/button-variants";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { cn } from "@/lib/utils";
import { Card } from "@/components/ui/card";

const fmt = (v: number) =>
  new Intl.NumberFormat("en-GH", { style: "currency", currency: "GHS", notation: "compact" }).format(v);
const money = (v: number) => `GH₵${v.toLocaleString("en-GH", { minimumFractionDigits: 2 })}`;

const PIE_COLORS = ["#dc2626", "#f8c022", "#22c55e", "#ef4444", "#3b82f6", "#8b5cf6", "#f59e0b"];
const STATUS_COLORS: Record<string, string> = {
  APPROVED: "#22c55e", COMPLETED: "#3b82f6", PENDING: "#f59e0b",
  REJECTED: "#ef4444", CANCELLED: "#6b7280",
};

interface Props {
  data: {
    statusBreakdown:   { status: string; count: number; revenue: number }[];
    facilityBreakdown: { facilityId: string; facilityName: string; count: number; revenue: number }[];
    categoryBreakdown: { category: string; count: number; revenue: number }[];
    avgValue: number;
    totalPaid: number;
  };
  downloadUrl: string;
}

export default function BookingsTab({ data, downloadUrl }: Props) {
  const total = data.statusBreakdown.reduce((s, b) => s + b.count, 0);
  const totalRevenue = data.statusBreakdown.reduce((s, b) => s + b.revenue, 0);

  return (
    <div className="space-y-6">
      {/* KPIs */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {[
          { label: "Total Bookings",    value: total },
          { label: "Total Donations",     value: money(totalRevenue) },
          { label: "Avg Booking Value", value: money(data.avgValue) },
          { label: "Donations Received",     value: data.totalPaid },
        ].map(({ label, value }) => (
          <Card key={label} className="p-4 border border-[var(--border)]">
            <p className="text-xs font-medium text-[var(--muted-foreground)]">{label}</p>
            <p className="text-xl font-bold mt-1 text-[var(--foreground)]">{value}</p>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* By Status */}
        <Card className="p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold text-[var(--foreground)]">Bookings by Status</h3>
            <a href={downloadUrl} className={cn(buttonVariants({ variant: "outline", size: "sm" }))}>Download CSV</a>
          </div>
          <div className="space-y-3">
            {data.statusBreakdown.map((b) => (
              <div key={b.status} className="flex items-center gap-3">
                <StatusBadge status={b.status} size="xs" className="w-24 justify-center" />
                <div className="flex-1 bg-muted rounded-full h-2.5 overflow-hidden">
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${total ? (b.count / total) * 100 : 0}%`,
                      background: STATUS_COLORS[b.status] ?? "#6b7280",
                    }}
                  />
                </div>
                <span className="text-sm font-semibold text-[var(--slate)] w-8 text-right">{b.count}</span>
                <span className="text-xs text-[var(--muted-foreground)] w-24 text-right">{money(b.revenue)}</span>
              </div>
            ))}
          </div>
        </Card>

        {/* By Category donut */}
        <Card className="p-6">
          <h3 className="font-semibold text-[var(--foreground)] mb-4">By Category</h3>
          {data.categoryBreakdown.length === 0 ? (
            <p className="text-sm text-[var(--muted-foreground)] text-center py-8">No data.</p>
          ) : (
            <ResponsiveContainer width="100%" height={220}>
              <PieChart>
                <Pie
                  data={data.categoryBreakdown.map((c) => ({ name: c.category, value: c.count }))}
                  dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={55} outerRadius={90}
                  label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`} labelLine={false}
                >
                  {data.categoryBreakdown.map((_, i) => <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          )}
        </Card>
      </div>

      {/* Top Facilities bar */}
      <Card className="p-6">
        <h3 className="font-semibold text-[var(--foreground)] mb-4">Donations by Facility</h3>
        {data.facilityBreakdown.length === 0 ? (
          <p className="text-sm text-[var(--muted-foreground)] text-center py-8">No facility bookings in this period.</p>
        ) : (
          <ResponsiveContainer width="100%" height={240}>
            <BarChart
              data={data.facilityBreakdown.map((f) => ({ name: f.facilityName, Bookings: f.count, Donations: f.revenue }))}
              layout="vertical"
              margin={{ left: 100, right: 16 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" horizontal={false} />
              <XAxis type="number" tickFormatter={fmt} tick={{ fontSize: 10, fill: "#6b7280" }} axisLine={false} tickLine={false} />
              <YAxis type="category" dataKey="name" tick={{ fontSize: 11, fill: "#6b7280" }} axisLine={false} tickLine={false} />
              <Tooltip formatter={(v: number, name) => name === "Donations" ? fmt(v) : v} contentStyle={{ borderRadius: 8, fontSize: 12 }} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Bar dataKey="Donations"  fill="#dc2626" radius={[0, 3, 3, 0]} />
              <Bar dataKey="Bookings" fill="#f8c022" radius={[0, 3, 3, 0]} />
            </BarChart>
          </ResponsiveContainer>
        )}
      </Card>
    </div>
  );
}

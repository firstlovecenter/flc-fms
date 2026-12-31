"use client";

import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  Legend, ResponsiveContainer,
} from "recharts";

interface MonthData {
  label: string;
  income: number;
  expenses: number;
  bookingRevenue: number;
}

const fmt = (v: number) =>
  new Intl.NumberFormat("en-GH", { style: "currency", currency: "GHS", notation: "compact" }).format(v);

export default function RevenueChart({ data }: { data: MonthData[] }) {
  if (data.length === 0) {
    return <p className="text-sm text-[var(--muted-foreground)] text-center py-8">No data yet.</p>;
  }

  const chartData = data.map((d) => ({
    month:          d.label,
    "Income":       d.income,
    "Facility Donations": d.bookingRevenue,
    "Expenses":     d.expenses,
  }));

  return (
    <ResponsiveContainer width="100%" height={280}>
      <BarChart data={chartData} margin={{ top: 0, right: 0, left: 0, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
        <XAxis dataKey="month" tick={{ fontSize: 12, fill: "#6b7280" }} axisLine={false} tickLine={false} />
        <YAxis tickFormatter={fmt} tick={{ fontSize: 11, fill: "#6b7280" }} axisLine={false} tickLine={false} />
        <Tooltip
          formatter={(value: number) => fmt(value)}
          contentStyle={{ borderRadius: "8px", border: "1px solid rgba(34,34,34,0.12)", fontSize: 12 }}
        />
        <Legend wrapperStyle={{ fontSize: 12, paddingTop: 12 }} />
        <Bar dataKey="Income"        fill="#22c55e" radius={[3, 3, 0, 0]} />
        <Bar dataKey="Facility Donations"  fill="#5dbcd2" radius={[3, 3, 0, 0]} />
        <Bar dataKey="Expenses"      fill="#ef4444" radius={[3, 3, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}

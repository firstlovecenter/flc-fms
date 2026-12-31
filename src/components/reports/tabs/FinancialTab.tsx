"use client";

import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
  PieChart, Pie, Cell,
} from "recharts";
import { buttonVariants } from "@/components/ui/button-variants";
import { cn } from "@/lib/utils";
import { Card } from "@/components/ui/card";

const fmt = (v: number) =>
  new Intl.NumberFormat("en-GH", { style: "currency", currency: "GHS", notation: "compact" }).format(v);
const money = (v: number) => `GH₵${v.toLocaleString("en-GH", { minimumFractionDigits: 2 })}`;

const PIE_COLORS = ["#f8c022", "#dc2626", "#22c55e", "#ef4444", "#3b82f6", "#8b5cf6", "#f59e0b", "#06b6d4"];

interface Props {
  data: {
    monthly:           { label: string; income: number; expenses: number; bookingRevenue: number }[];
    incomeByCategory:  { category: string; total: number; count: number }[];
    expenseByCategory: { category: string; total: number; count: number }[];
  };
  downloadUrl: string;
}

export default function FinancialTab({ data, downloadUrl }: Props) {
  const totalIncome   = data.monthly.reduce((s, m) => s + m.income + m.bookingRevenue, 0);
  const totalExpenses = data.monthly.reduce((s, m) => s + m.expenses, 0);
  const net           = totalIncome - totalExpenses;

  const chartData = data.monthly.map((d) => ({
    month:          d.label,
    "Income":       d.income,
    "Facility Donations": d.bookingRevenue,
    "Expenses":     d.expenses,
  }));

  return (
    <div className="space-y-6">
      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[
          { label: "Total Income",   value: money(totalIncome),   cls: "text-emerald-700",  bg: "bg-emerald-50 border-emerald-200" },
          { label: "Total Expenses", value: money(totalExpenses), cls: "text-red-700",    bg: "bg-red-50 border-red-200" },
          { label: "Net Balance",    value: money(net),           cls: net >= 0 ? "text-emerald-700" : "text-red-700", bg: net >= 0 ? "bg-emerald-50 border-emerald-200" : "bg-red-50 border-red-200" },
        ].map(({ label, value, cls, bg }) => (
          <Card key={label} className={`p-4 border ${bg}`}>
            <p className="text-xs font-medium text-[var(--muted-foreground)]">{label}</p>
            <p className={`text-xl font-bold mt-1 ${cls}`}>{value}</p>
          </Card>
        ))}
      </div>

      {/* Monthly Bar Chart */}
      <Card className="p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-semibold text-[var(--foreground)]">Monthly Financial Overview</h3>
          <a href={downloadUrl} className={cn(buttonVariants({ variant: "outline", size: "sm" }))}>Download CSV</a>
        </div>
        {data.monthly.length === 0 ? (
          <p className="text-sm text-[var(--muted-foreground)] text-center py-8">No data for selected period.</p>
        ) : (
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={chartData} margin={{ top: 0, right: 0, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
              <XAxis dataKey="month" tick={{ fontSize: 11, fill: "#6b7280" }} axisLine={false} tickLine={false} />
              <YAxis tickFormatter={fmt} tick={{ fontSize: 10, fill: "#6b7280" }} axisLine={false} tickLine={false} />
              <Tooltip formatter={(v: number) => fmt(v)} contentStyle={{ borderRadius: 8, fontSize: 12 }} />
              <Legend wrapperStyle={{ fontSize: 12, paddingTop: 12 }} />
              <Bar dataKey="Income"        fill="#22c55e" radius={[3, 3, 0, 0]} />
              <Bar dataKey="Facility Donations"  fill="#5dbcd2" radius={[3, 3, 0, 0]} />
              <Bar dataKey="Expenses"      fill="#ef4444" radius={[3, 3, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        )}
      </Card>

      {/* Pie charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="p-6">
          <h3 className="font-semibold text-[var(--foreground)] mb-4">Income by Category</h3>
          {data.incomeByCategory.length === 0 ? (
            <p className="text-sm text-[var(--muted-foreground)] text-center py-8">No income recorded.</p>
          ) : (
            <ResponsiveContainer width="100%" height={220}>
              <PieChart>
                <Pie data={data.incomeByCategory.map((c) => ({ name: c.category, value: c.total }))}
                  dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={80} label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`} labelLine={false}>
                  {data.incomeByCategory.map((_, i) => <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
                </Pie>
                <Tooltip formatter={(v: number) => fmt(v)} />
              </PieChart>
            </ResponsiveContainer>
          )}
        </Card>

        <Card className="p-6">
          <h3 className="font-semibold text-[var(--foreground)] mb-4">Expenses by Category</h3>
          {data.expenseByCategory.length === 0 ? (
            <p className="text-sm text-[var(--muted-foreground)] text-center py-8">No approved expenses.</p>
          ) : (
            <ResponsiveContainer width="100%" height={220}>
              <PieChart>
                <Pie data={data.expenseByCategory.map((c) => ({ name: c.category, value: c.total }))}
                  dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={80} label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`} labelLine={false}>
                  {data.expenseByCategory.map((_, i) => <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
                </Pie>
                <Tooltip formatter={(v: number) => fmt(v)} />
              </PieChart>
            </ResponsiveContainer>
          )}
        </Card>
      </div>

      {/* Monthly breakdown table */}
      <Card className="p-6 overflow-x-auto">
        <h3 className="font-semibold text-[var(--foreground)] mb-4">Monthly Breakdown</h3>
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-[var(--border)]">
              {["Month", "Income", "Facility Donations", "Expenses", "Net"].map((h) => (
                <th key={h} className="whitespace-nowrap px-5 py-3 text-left text-xs font-medium text-neutral-500">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.monthly.map((m) => {
              const net = m.income + m.bookingRevenue - m.expenses;
              return (
                <tr key={m.label} className="border-t border-neutral-100 transition-colors hover:bg-neutral-50">
                  <td className="py-2 px-3 font-medium text-[var(--foreground)]">{m.label}</td>
                  <td className="py-2 px-3 text-emerald-700">{money(m.income)}</td>
                  <td className="py-2 px-3 text-blue-700">{money(m.bookingRevenue)}</td>
                  <td className="py-2 px-3 text-red-700">{money(m.expenses)}</td>
                  <td className={`py-2 px-3 font-semibold ${net >= 0 ? "text-emerald-700" : "text-red-700"}`}>{money(net)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </Card>
    </div>
  );
}

'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  Plus,
  BarChart2,
  Wallet,
  Receipt,
  Trophy,
  AlertTriangle,
  ArrowRight,
  Package,
  TrendingUp,
  Sparkles,
  ScanLine,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { formatINR } from '@/lib/money';
import { formatDateTimeIN, getGreeting, daysSince } from '@/lib/utils';
import {
  buildDailySeries,
  summarizeBusinessFinancials,
  type ExpenseMetricInput,
  type InvoiceItemMetricInput,
  type InvoiceMetricInput,
} from '@/lib/analytics/business-metrics';
import type { Product } from '@/types/database';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';

export function DashboardClient({
  ownerFirstName,
  businessName,
  invoices,
  invoiceItems,
  expenses,
  products,
}: {
  ownerFirstName: string;
  businessName: string;
  invoices: InvoiceMetricInput[];
  invoiceItems: InvoiceItemMetricInput[];
  expenses: ExpenseMetricInput[];
  products: Product[];
}) {
  const [rangeDays, setRangeDays] = React.useState<7 | 30 | 90>(7);

  const summary = React.useMemo(
    () => summarizeBusinessFinancials(invoices, invoiceItems, expenses, rangeDays),
    [invoices, invoiceItems, expenses, rangeDays]
  );

  const chartData = React.useMemo(
    () =>
      buildDailySeries(invoices, expenses, rangeDays).map((pt) => ({
        ...pt,
        salesRupees: Math.round(pt.salesPaise / 100),
        expenseRupees: Math.round(pt.expensesPaise / 100),
      })),
    [invoices, expenses, rangeDays]
  );

  const moneyToCollect = React.useMemo(() => {
    return invoices
      .filter((i) => i.status !== 'cancelled' && Number(i.balance_paise) > 0)
      .slice(0, 4);
  }, [invoices]);

  const lowStock = React.useMemo(() => {
    return products
      .filter((p) => !p.is_service && Number(p.stock_quantity) <= Number(p.min_stock))
      .slice(0, 4);
  }, [products]);

  const recentTransactions = React.useMemo(
    () => invoices.filter((i) => i.status !== 'cancelled').slice(0, 5),
    [invoices]
  );

  const kpis = [
    {
      label: `${rangeDays}D Sales`,
      value: formatINR(summary.revenuePaise),
      delta: summary.deltas.salesPct,
      icon: BarChart2,
      iconBg: 'bg-sky-50 text-sky-600 border-sky-200/70',
      topBar: 'from-sky-500 to-cyan-500',
    },
    {
      label: 'Gross Profit',
      value: formatINR(summary.grossProfitPaise),
      delta: summary.deltas.grossProfitPct,
      icon: TrendingUp,
      iconBg: 'bg-emerald-50 text-emerald-600 border-emerald-200/70',
      topBar: 'from-emerald-500 to-teal-500',
    },
    {
      label: 'Expenses',
      value: formatINR(summary.expensesPaise),
      delta: summary.deltas.expensesPct,
      icon: Receipt,
      iconBg: 'bg-amber-50 text-amber-600 border-amber-200/70',
      topBar: 'from-amber-500 to-orange-500',
      invertColor: true,
    },
    {
      label: 'Net Profit',
      value: formatINR(summary.netProfitPaise),
      delta: summary.deltas.netProfitPct,
      icon: Trophy,
      iconBg: 'bg-indigo-50 text-indigo-600 border-indigo-200/70',
      topBar: 'from-indigo-500 to-violet-500',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Executive Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-950">
              {getGreeting()}, {ownerFirstName}
            </h1>
            <Badge variant="emerald" className="hidden sm:inline-flex">
              Live Ledger
            </Badge>
          </div>
          <p className="text-sm text-slate-500 mt-1">
            Executive performance snapshot for <span className="font-semibold text-slate-700">{businessName}</span> over the last {rangeDays} days.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex rounded-xl border border-slate-200/90 bg-white p-1 shadow-2xs">
            {([7, 30, 90] as const).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setRangeDays(d)}
                className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer transition-all ${
                  rangeDays === d
                    ? 'bg-[#0B1220] text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {d}D
              </button>
            ))}
          </div>

          <Link
            href="/intelligence"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50 shadow-2xs transition-colors"
          >
            <Sparkles className="h-4 w-4 text-emerald-600" />
            Ask AI
          </Link>

          <Link
            href="/billing"
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-b from-emerald-500 to-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-[0_2px_10px_rgba(5,150,105,0.28)] hover:from-emerald-600 hover:to-emerald-700 transition-all"
          >
            <Plus className="h-4 w-4" />
            Create Bill
          </Link>
        </div>
      </div>

      {/* 4 Luxury KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          const isPositive = kpi.delta >= 0;
          const deltaTone = kpi.invertColor
            ? isPositive
              ? 'bg-rose-50 text-rose-700 border-rose-200/70'
              : 'bg-emerald-50 text-emerald-700 border-emerald-200/70'
            : isPositive
            ? 'bg-emerald-50 text-emerald-700 border-emerald-200/70'
            : 'bg-rose-50 text-rose-700 border-rose-200/70';

          return (
            <Card key={kpi.label} className="overflow-hidden hover:shadow-md transition-shadow">
              <div className={`h-1 w-full bg-gradient-to-r ${kpi.topBar}`} />
              <CardContent className="p-5 flex items-center gap-4">
                <div
                  className={`h-12 w-12 rounded-2xl border flex items-center justify-center shrink-0 ${kpi.iconBg}`}
                >
                  <Icon className="h-5 w-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    {kpi.label}
                  </p>
                  <p className="text-2xl font-extrabold text-slate-950 tabular-nums truncate mt-0.5">
                    {kpi.value}
                  </p>
                  <span
                    className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold mt-1.5 ${deltaTone}`}
                  >
                    {isPositive ? '↑' : '↓'} {Math.abs(kpi.delta)}% vs prev {rangeDays}d
                  </span>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Main Grid: Chart + Receivables / Low Stock */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Card className="lg:col-span-8">
          <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-4">
            <div className="flex items-center gap-2.5">
              <div className="h-8 w-8 rounded-xl bg-emerald-50 border border-emerald-200/70 text-emerald-600 flex items-center justify-center">
                <TrendingUp className="h-4 w-4" />
              </div>
              <div>
                <CardTitle>Revenue &amp; Cashflow Overview</CardTitle>
                <p className="text-xs text-slate-500">
                  {summary.invoiceCount} invoices · Net margin {(summary.netMarginBps / 100).toFixed(1)}% · GST {formatINR(summary.taxCollectedPaise)}
                </p>
              </div>
            </div>
            <Badge variant="default">INR (Paise-Exact)</Badge>
          </CardHeader>
          <CardContent className="h-72 pt-5">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData}>
                <defs>
                  <linearGradient id="bizosSalesGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#059669" stopOpacity={0.26} />
                    <stop offset="95%" stopColor="#059669" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="bizosExpGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#F59E0B" stopOpacity={0.18} />
                    <stop offset="95%" stopColor="#F59E0B" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => `₹${Number(v).toLocaleString('en-IN')}`}
                />
                <Tooltip
                  formatter={(v, name) => [
                    `₹${Number(v).toLocaleString('en-IN')}`,
                    name === 'salesRupees' ? 'Sales' : 'Expenses',
                  ]}
                  contentStyle={{
                    borderRadius: '14px',
                    borderColor: '#E2E8F0',
                    boxShadow: '0 10px 25px -5px rgba(15, 23, 42, 0.12)',
                    fontSize: '12px',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="salesRupees"
                  stroke="#059669"
                  strokeWidth={2.5}
                  fill="url(#bizosSalesGrad)"
                />
                <Area
                  type="monotone"
                  dataKey="expenseRupees"
                  stroke="#D97706"
                  strokeWidth={1.75}
                  fill="url(#bizosExpGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <div className="lg:col-span-4 space-y-5">
          {/* Money to Collect */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <div className="flex items-center gap-2">
                <Wallet className="h-4 w-4 text-sky-600" />
                <CardTitle>Money to Collect</CardTitle>
              </div>
              <Link
                href="/customers"
                className="text-xs font-semibold text-sky-600 hover:underline flex items-center gap-1"
              >
                View All <ArrowRight className="h-3 w-3" />
              </Link>
            </CardHeader>
            <CardContent className="space-y-3">
              {moneyToCollect.length === 0 ? (
                <p className="text-xs text-slate-500 py-3">
                  No pending customer receivables. Great job!
                </p>
              ) : (
                moneyToCollect.map((inv) => {
                  const age = daysSince(inv.issued_at);
                  return (
                    <div
                      key={inv.id}
                      className="flex items-center justify-between text-sm py-1.5 border-b border-slate-100 last:border-0"
                    >
                      <span className="font-medium text-slate-800 truncate pr-2">
                        {inv.customer?.name ?? inv.invoice_number}
                      </span>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-bold tabular-nums text-slate-950">
                          {formatINR(inv.balance_paise)}
                        </span>
                        <Badge variant="rose">{age}d</Badge>
                      </div>
                    </div>
                  );
                })
              )}
            </CardContent>
          </Card>

          {/* Low Stock Alerts */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-rose-500" />
                <CardTitle>Low Stock Alerts</CardTitle>
              </div>
              <Link
                href="/products"
                className="text-xs font-semibold text-sky-600 hover:underline flex items-center gap-1"
              >
                View All <ArrowRight className="h-3 w-3" />
              </Link>
            </CardHeader>
            <CardContent className="space-y-3">
              {lowStock.length === 0 ? (
                <p className="text-xs text-slate-500 py-3">
                  All tracked inventory items are above minimum thresholds.
                </p>
              ) : (
                lowStock.map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between text-sm py-1.5 border-b border-slate-100 last:border-0"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="h-7 w-7 rounded-lg bg-rose-50 border border-rose-200/60 flex items-center justify-center shrink-0">
                        <Package className="h-3.5 w-3.5 text-rose-600" />
                      </div>
                      <span className="font-medium text-slate-800 truncate">{p.name}</span>
                    </div>
                    <Badge variant="rose" className="tabular-nums">
                      {p.stock_quantity} left
                    </Badge>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Bottom Row: Recent Transactions + Dark Executive AI Command Card */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Card className="lg:col-span-8">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Recent Transactions</CardTitle>
            <Link
              href="/billing"
              className="text-xs font-semibold text-emerald-700 hover:underline flex items-center gap-1"
            >
              Open Billing <ArrowRight className="h-3 w-3" />
            </Link>
          </CardHeader>
          <CardContent className="p-0 overflow-x-auto">
            {recentTransactions.length === 0 ? (
              <p className="p-6 text-xs text-slate-500">
                No transactions yet. Create your first invoice to see sales here.
              </p>
            ) : (
              <table className="w-full text-sm">
                <thead className="border-b border-slate-100 bg-slate-50/70 text-left text-xs font-semibold text-slate-500">
                  <tr>
                    <th className="px-5 py-3">Invoice No.</th>
                    <th className="px-4 py-3">Customer</th>
                    <th className="px-4 py-3 text-right">Amount</th>
                    <th className="px-4 py-3">Payment Status</th>
                    <th className="px-5 py-3 text-right">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {recentTransactions.map((inv) => (
                    <tr key={inv.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="px-5 py-3 font-semibold text-slate-950">
                        {inv.invoice_number}
                      </td>
                      <td className="px-4 py-3 text-slate-700">
                        {inv.customer?.name ?? 'Walk-in Customer'}
                      </td>
                      <td className="px-4 py-3 text-right font-bold text-slate-950 tabular-nums">
                        {formatINR(inv.total_paise)}
                      </td>
                      <td className="px-4 py-3">
                        <Badge
                          variant={
                            inv.status === 'paid'
                              ? 'emerald'
                              : inv.status === 'partial'
                              ? 'amber'
                              : 'sky'
                          }
                        >
                          {inv.status}
                        </Badge>
                      </td>
                      <td className="px-5 py-3 text-right text-xs text-slate-500">
                        {formatDateTimeIN(inv.issued_at)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-4 border-slate-800 bg-[#0B1220] text-white bizos-grid-dark">
          <CardContent className="p-6 flex flex-col justify-between h-full space-y-5">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="h-11 w-11 rounded-2xl bg-emerald-500/20 border border-emerald-400/30 text-emerald-300 flex items-center justify-center">
                  <Sparkles className="h-5 w-5" />
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 border border-emerald-400/30 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  AI Command
                </span>
              </div>
              <h3 className="text-lg font-bold text-white">
                BizOS Intelligence Hub
              </h3>
              <p className="text-xs text-slate-300 leading-relaxed">
                Ask your grounded Gemini Copilot about profit margins, top SKUs,
                or overdue credit, inspect your 0–100 Health Score, or scan supplier bills.
              </p>
            </div>

            <div className="space-y-2">
              <Link
                href="/intelligence"
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-emerald-500 to-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:from-emerald-600 hover:to-emerald-700 transition-all"
              >
                <Sparkles className="h-4 w-4" />
                Open AI Copilot
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/intelligence?tab=scanner"
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/[0.05] px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-white/10 transition-colors"
              >
                <ScanLine className="h-3.5 w-3.5 text-emerald-400" />
                Scan Purchase Invoice
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

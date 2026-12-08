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
      iconBg: 'bg-sky-50 text-sky-600',
    },
    {
      label: 'Gross Profit',
      value: formatINR(summary.grossProfitPaise),
      delta: summary.deltas.grossProfitPct,
      icon: TrendingUp,
      iconBg: 'bg-emerald-50 text-emerald-600',
    },
    {
      label: 'Expenses',
      value: formatINR(summary.expensesPaise),
      delta: summary.deltas.expensesPct,
      icon: Receipt,
      iconBg: 'bg-amber-50 text-amber-600',
      invertColor: true,
    },
    {
      label: 'Net Profit',
      value: formatINR(summary.netProfitPaise),
      delta: summary.deltas.netProfitPct,
      icon: Trophy,
      iconBg: 'bg-violet-50 text-violet-600',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            {getGreeting()}, {ownerFirstName}
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Here&apos;s how {businessName} is performing over the last {rangeDays} days.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1">
            {([7, 30, 90] as const).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setRangeDays(d)}
                className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                  rangeDays === d
                    ? 'bg-emerald-600 text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {d}D
              </button>
            ))}
          </div>

          <Link
            href="/billing"
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-emerald-700"
          >
            <Plus className="h-4 w-4" />
            Create Bill
          </Link>
        </div>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          const isPositive = kpi.delta >= 0;
          const deltaTone = kpi.invertColor
            ? isPositive
              ? 'text-rose-600'
              : 'text-emerald-600'
            : isPositive
            ? 'text-emerald-600'
            : 'text-rose-600';

          return (
            <Card key={kpi.label}>
              <CardContent className="p-5 flex items-center gap-4">
                <div
                  className={`h-12 w-12 rounded-2xl flex items-center justify-center shrink-0 ${kpi.iconBg}`}
                >
                  <Icon className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-medium text-slate-500">{kpi.label}</p>
                  <p className="text-2xl font-bold text-slate-900 tabular-nums truncate">
                    {kpi.value}
                  </p>
                  <p className={`text-[11px] font-semibold mt-0.5 ${deltaTone}`}>
                    {isPositive ? '↑' : '↓'} {Math.abs(kpi.delta)}% vs prev {rangeDays}d
                  </p>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Main Grid: Chart + Money to Collect / Low Stock */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Card className="lg:col-span-8">
          <CardHeader className="flex flex-row items-center justify-between">
            <div className="flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-emerald-600" />
              <CardTitle>Sales Overview</CardTitle>
            </div>
            <span className="text-xs font-medium text-slate-500">
              {summary.invoiceCount} invoices in window
            </span>
          </CardHeader>
          <CardContent className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData}>
                <defs>
                  <linearGradient id="bizosSalesGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#059669" stopOpacity={0.22} />
                    <stop offset="95%" stopColor="#059669" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" />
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
                  formatter={(v) => [`₹${Number(v).toLocaleString('en-IN')}`, 'Sales']}
                  contentStyle={{
                    borderRadius: '12px',
                    borderColor: '#E2E8F0',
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
                      className="flex items-center justify-between text-sm py-1 border-b border-slate-50 last:border-0"
                    >
                      <span className="font-medium text-slate-800 truncate pr-2">
                        {inv.customer?.name ?? inv.invoice_number}
                      </span>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-semibold tabular-nums text-slate-900">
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
                    className="flex items-center justify-between text-sm py-1 border-b border-slate-50 last:border-0"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="h-7 w-7 rounded-lg bg-slate-100 flex items-center justify-center shrink-0">
                        <Package className="h-3.5 w-3.5 text-slate-500" />
                      </div>
                      <span className="font-medium text-slate-800 truncate">{p.name}</span>
                    </div>
                    <span className="text-xs font-bold text-rose-600 shrink-0 tabular-nums">
                      {p.stock_quantity} left
                    </span>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Bottom Row: Recent Transactions + Grow Your Business CTA */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Card className="lg:col-span-8">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Recent Transactions</CardTitle>
            <Link
              href="/billing"
              className="text-xs font-semibold text-sky-600 hover:underline flex items-center gap-1"
            >
              View All <ArrowRight className="h-3 w-3" />
            </Link>
          </CardHeader>
          <CardContent className="p-0 overflow-x-auto">
            {recentTransactions.length === 0 ? (
              <p className="p-6 text-xs text-slate-500">
                No transactions yet. Create your first invoice to see sales here.
              </p>
            ) : (
              <table className="w-full text-sm">
                <thead className="border-b border-slate-100 text-left text-xs font-semibold text-slate-500">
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
                    <tr key={inv.id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3 font-semibold text-slate-900">
                        {inv.invoice_number}
                      </td>
                      <td className="px-4 py-3 text-slate-700">
                        {inv.customer?.name ?? 'Walk-in Customer'}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold tabular-nums">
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

        <Card className="lg:col-span-4 border-emerald-100 bg-gradient-to-br from-emerald-50 via-white to-teal-50">
          <CardContent className="p-6 flex flex-col justify-between h-full space-y-4">
            <div className="space-y-2">
              <div className="h-11 w-11 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
                <TrendingUp className="h-6 w-6" />
              </div>
              <h3 className="text-lg font-bold text-slate-900">
                Grow Your Business with BizOS
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Track sales, manage stock, inspect business health scores, scan
                supplier bills, and chat with your AI Business Copilot.
              </p>
            </div>
            <Link
              href="/intelligence"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700"
            >
              Open BizOS Intelligence
              <ArrowRight className="h-4 w-4" />
            </Link>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

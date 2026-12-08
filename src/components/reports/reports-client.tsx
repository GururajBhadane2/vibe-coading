'use client';

import * as React from 'react';
import { Download, Printer } from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from 'recharts';
import { formatINR, bpsToPercentLabel } from '@/lib/money';
import { escapeCsvCell } from '@/lib/security';
import { toISODate } from '@/lib/utils';
import {
  buildDailySeries,
  summarizeBusinessFinancials,
  type ExpenseMetricInput,
  type InvoiceItemMetricInput,
  type InvoiceMetricInput,
} from '@/lib/analytics/business-metrics';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

export function ReportsClient({
  businessName,
  invoices,
  invoiceItems,
  expenses,
}: {
  businessName: string;
  invoices: InvoiceMetricInput[];
  invoiceItems: InvoiceItemMetricInput[];
  expenses: ExpenseMetricInput[];
}) {
  const [days, setDays] = React.useState<30 | 90 | 365>(30);

  const summary = React.useMemo(
    () => summarizeBusinessFinancials(invoices, invoiceItems, expenses, days),
    [invoices, invoiceItems, expenses, days]
  );

  const series = React.useMemo(
    () =>
      buildDailySeries(invoices, expenses, Math.min(days, 30)).map((pt) => ({
        label: pt.label,
        Sales: Math.round(pt.salesPaise / 100),
        Expenses: Math.round(pt.expensesPaise / 100),
      })),
    [invoices, expenses, days]
  );

  const gstSummary = React.useMemo(() => {
    const map = new Map<number, { taxablePaise: number; taxPaise: number }>();
    for (const item of invoiceItems) {
      const curr = map.get(item.gst_rate_bps) ?? { taxablePaise: 0, taxPaise: 0 };
      const lineTotal = Number(item.line_total_paise);
      const tax = Number(item.tax_paise);
      curr.taxablePaise += Math.max(0, lineTotal - tax);
      curr.taxPaise += tax;
      map.set(item.gst_rate_bps, curr);
    }
    return Array.from(map.entries())
      .map(([bps, vals]) => ({ bps, ...vals }))
      .sort((a, b) => a.bps - b.bps);
  }, [invoiceItems]);

  const topProducts = React.useMemo(() => {
    const map = new Map<string, { name: string; qty: number; revenuePaise: number; profitPaise: number }>();
    for (const item of invoiceItems) {
      const key = item.product_id || item.description;
      const curr = map.get(key) ?? { name: item.description, qty: 0, revenuePaise: 0, profitPaise: 0 };
      const rev = Number(item.line_total_paise) - Number(item.tax_paise);
      const cogs = Math.round(Number(item.quantity) * Number(item.cost_price_paise));
      curr.qty += Number(item.quantity);
      curr.revenuePaise += rev;
      curr.profitPaise += rev - cogs;
      map.set(key, curr);
    }
    return Array.from(map.values())
      .sort((a, b) => b.revenuePaise - a.revenuePaise)
      .slice(0, 10);
  }, [invoiceItems]);

  function exportReportCsv() {
    const rows = [
      ['Report', 'Business', 'Window Days', 'Revenue (INR)', 'GST Collected (INR)', 'COGS (INR)', 'Gross Profit (INR)', 'Expenses (INR)', 'Net Profit (INR)'].map(escapeCsvCell).join(','),
      [
        'Profit & Loss',
        businessName,
        days,
        (summary.revenuePaise / 100).toFixed(2),
        (summary.taxCollectedPaise / 100).toFixed(2),
        (summary.cogsPaise / 100).toFixed(2),
        (summary.grossProfitPaise / 100).toFixed(2),
        (summary.expensesPaise / 100).toFixed(2),
        (summary.netProfitPaise / 100).toFixed(2),
      ].map(escapeCsvCell).join(','),
    ];
    const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `bizos-pnl-${toISODate()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 no-print">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Financial Reports & GST</h1>
          <p className="text-sm text-slate-500">
            Profit & Loss, GST slab summary, and product profitability in integer paise.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1">
            {([30, 90, 365] as const).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDays(d)}
                className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                  days === d ? 'bg-emerald-600 text-white' : 'text-slate-600'
                }`}
              >
                {d === 365 ? '1Y' : `${d}D`}
              </button>
            ))}
          </div>
          <Button variant="outline" onClick={exportReportCsv}>
            <Download className="h-4 w-4" />
            Export P&L CSV
          </Button>
          <Button variant="outline" onClick={() => window.print()}>
            <Printer className="h-4 w-4" />
            Print
          </Button>
        </div>
      </div>

      {/* P&L Statement */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-slate-500">Gross Revenue</p>
            <p className="text-xl font-bold tabular-nums mt-1">{formatINR(summary.revenuePaise)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-slate-500">GST Collected</p>
            <p className="text-xl font-bold tabular-nums mt-1">{formatINR(summary.taxCollectedPaise)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-slate-500">Gross Profit ({bpsToPercentLabel(summary.grossMarginBps)})</p>
            <p className="text-xl font-bold text-emerald-600 tabular-nums mt-1">
              {formatINR(summary.grossProfitPaise)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-slate-500">Operating Expenses</p>
            <p className="text-xl font-bold text-amber-600 tabular-nums mt-1">
              {formatINR(summary.expensesPaise)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-slate-500">Net Profit ({bpsToPercentLabel(summary.netMarginBps)})</p>
            <p
              className={`text-xl font-bold tabular-nums mt-1 ${
                summary.netProfitPaise >= 0 ? 'text-emerald-700' : 'text-rose-600'
              }`}
            >
              {formatINR(summary.netProfitPaise)}
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Daily Sales vs Expenses (Last 30 Days)</CardTitle>
        </CardHeader>
        <CardContent className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={series}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
              <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748B' }} />
              <YAxis tick={{ fontSize: 11, fill: '#64748B' }} />
              <Tooltip formatter={(v) => `₹${Number(v).toLocaleString('en-IN')}`} />
              <Legend />
              <Bar dataKey="Sales" fill="#059669" radius={[6, 6, 0, 0]} />
              <Bar dataKey="Expenses" fill="#F59E0B" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>GST Tax Slab Breakdown</CardTitle>
          </CardHeader>
          <CardContent className="p-0 overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-slate-100 bg-slate-50/70 text-left text-xs text-slate-500">
                <tr>
                  <th className="px-5 py-3">GST Slab</th>
                  <th className="px-4 py-3 text-right">Taxable Value</th>
                  <th className="px-5 py-3 text-right">GST Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {gstSummary.map((row) => (
                  <tr key={row.bps}>
                    <td className="px-5 py-3 font-semibold">{bpsToPercentLabel(row.bps)}</td>
                    <td className="px-4 py-3 text-right tabular-nums">
                      {formatINR(row.taxablePaise)}
                    </td>
                    <td className="px-5 py-3 text-right tabular-nums font-semibold">
                      {formatINR(row.taxPaise)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Top Performing Products</CardTitle>
          </CardHeader>
          <CardContent className="p-0 overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-slate-100 bg-slate-50/70 text-left text-xs text-slate-500">
                <tr>
                  <th className="px-5 py-3">Item</th>
                  <th className="px-4 py-3 text-right">Units</th>
                  <th className="px-4 py-3 text-right">Net Sales</th>
                  <th className="px-5 py-3 text-right">Gross Profit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {topProducts.map((p) => (
                  <tr key={p.name}>
                    <td className="px-5 py-3 font-medium text-slate-900">{p.name}</td>
                    <td className="px-4 py-3 text-right tabular-nums">{p.qty}</td>
                    <td className="px-4 py-3 text-right tabular-nums">
                      {formatINR(p.revenuePaise)}
                    </td>
                    <td className="px-5 py-3 text-right tabular-nums font-semibold text-emerald-700">
                      {formatINR(p.profitPaise)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

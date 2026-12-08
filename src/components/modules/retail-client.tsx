'use client';

import * as React from 'react';
import Link from 'next/link';
import { ShoppingBag, AlertTriangle, TrendingUp, Wallet, PackageX, ArrowRight } from 'lucide-react';
import { formatINR } from '@/lib/money';
import { daysSince } from '@/lib/utils';
import type { SmartInventoryItem } from '@/lib/ai/smart-inventory';
import type { InvoiceItemMetricInput, InvoiceMetricInput } from '@/lib/analytics/business-metrics';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';

interface RetailProduct {
  id: string;
  name: string;
  sku: string;
  unit: string;
  cost_price_paise: number;
  selling_price_paise: number;
  stock_quantity: number;
  min_stock: number;
  is_service: boolean;
}

export function RetailClient({
  products,
  invoices,
  invoiceItems,
  reorderRecommendations,
  deadStock,
}: {
  products: RetailProduct[];
  invoices: InvoiceMetricInput[];
  invoiceItems: InvoiceItemMetricInput[];
  reorderRecommendations: SmartInventoryItem[];
  deadStock: SmartInventoryItem[];
}) {
  const creditInvoices = React.useMemo(
    () =>
      invoices
        .filter((i) => i.status !== 'cancelled' && Number(i.balance_paise) > 0)
        .sort((a, b) => Number(b.balance_paise) - Number(a.balance_paise)),
    [invoices]
  );

  const profitabilityRows = React.useMemo(() => {
    const soldMap = new Map<string, { units: number; revPaise: number; cogsPaise: number }>();
    for (const it of invoiceItems) {
      if (!it.product_id) continue;
      const curr = soldMap.get(it.product_id) ?? { units: 0, revPaise: 0, cogsPaise: 0 };
      curr.units += Number(it.quantity);
      curr.revPaise += Number(it.line_total_paise) - Number(it.tax_paise);
      curr.cogsPaise += Math.round(Number(it.quantity) * Number(it.cost_price_paise));
      soldMap.set(it.product_id, curr);
    }

    return products
      .map((p) => {
        const unitMarginPaise = p.selling_price_paise - p.cost_price_paise;
        const marginPct =
          p.selling_price_paise > 0
            ? Math.round((unitMarginPaise / p.selling_price_paise) * 100)
            : 0;
        const stats = soldMap.get(p.id) ?? { units: 0, revPaise: 0, cogsPaise: 0 };
        return {
          ...p,
          unitMarginPaise,
          marginPct,
          unitsSold: stats.units,
          realizedProfitPaise: stats.revPaise - stats.cogsPaise,
        };
      })
      .sort((a, b) => b.realizedProfitPaise - a.realizedProfitPaise);
  }, [products, invoiceItems]);

  const deadStockCapitalPaise = deadStock.reduce(
    (sum, d) => {
      const prod = products.find((p) => p.id === d.productId);
      return sum + (prod ? Math.round(d.currentStock * prod.cost_price_paise) : 0);
    },
    0
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold text-slate-900">Retail Operations</h1>
            <Badge variant="emerald">Shared Billing & Stock</Badge>
          </div>
          <p className="text-sm text-slate-500">
            SKU profitability, unsold inventory capital, customer credit aging, and reorder queue.
          </p>
        </div>
        <Link
          href="/billing"
          className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
        >
          <ShoppingBag className="h-4 w-4" />
          Open Retail POS
        </Link>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-5">
            <p className="text-xs text-slate-500">Reorder Queue</p>
            <p className="text-2xl font-bold text-rose-600 mt-1 tabular-nums">
              {reorderRecommendations.length} SKUs
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-xs text-slate-500">Unsold / Dead Stock</p>
            <p className="text-2xl font-bold text-amber-600 mt-1 tabular-nums">
              {deadStock.length} SKUs
            </p>
            <p className="text-[11px] text-slate-500 mt-0.5">
              {formatINR(deadStockCapitalPaise)} tied up
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-xs text-slate-500">Pending Customer Credit</p>
            <p className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">
              {formatINR(creditInvoices.reduce((s, i) => s + Number(i.balance_paise), 0))}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-xs text-slate-500">Top Profitable SKU</p>
            <p className="text-base font-bold text-emerald-700 mt-1 truncate">
              {profitabilityRows[0]?.name ?? '—'}
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-rose-500" />
              <CardTitle>Reorder Recommendations</CardTitle>
            </div>
            <Link href="/intelligence" className="text-xs font-semibold text-emerald-700 hover:underline flex items-center gap-1">
              Approve in AI Hub <ArrowRight className="h-3 w-3" />
            </Link>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {reorderRecommendations.length === 0 ? (
              <p className="text-xs text-slate-500">All retail stock levels look healthy.</p>
            ) : (
              reorderRecommendations.slice(0, 6).map((r) => (
                <div key={r.productId} className="flex items-center justify-between rounded-xl border border-slate-100 p-3">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{r.name}</p>
                    <p className="text-xs text-slate-500">
                      Current: {r.currentStock} · Velocity: {r.dailyVelocity}/day
                    </p>
                  </div>
                  <div className="text-right">
                    <Badge variant="rose">Order +{r.recommendedOrderQty}</Badge>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      {formatINR(r.estimatedOrderCostPaise)}
                    </p>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div className="flex items-center gap-2">
              <Wallet className="h-4 w-4 text-sky-600" />
              <CardTitle>Customer Credit Aging</CardTitle>
            </div>
            <Link href="/billing" className="text-xs font-semibold text-sky-600 hover:underline flex items-center gap-1">
              Collect <ArrowRight className="h-3 w-3" />
            </Link>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {creditInvoices.length === 0 ? (
              <p className="text-xs text-slate-500">Zero pending credit invoices.</p>
            ) : (
              creditInvoices.slice(0, 6).map((inv) => (
                <div key={inv.id} className="flex items-center justify-between rounded-xl border border-slate-100 p-3 text-sm">
                  <div>
                    <p className="font-semibold text-slate-900">
                      {inv.customer?.name ?? inv.invoice_number}
                    </p>
                    <p className="text-xs text-slate-500">{inv.invoice_number}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold tabular-nums">{formatINR(inv.balance_paise)}</span>
                    <Badge variant="rose">{daysSince(inv.issued_at)}d</Badge>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Card className="lg:col-span-8">
          <CardHeader className="flex flex-row items-center gap-2">
            <TrendingUp className="h-4 w-4 text-emerald-600" />
            <CardTitle>Product Profitability</CardTitle>
          </CardHeader>
          <CardContent className="p-0 overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-slate-100 bg-slate-50/70 text-left text-xs text-slate-500">
                <tr>
                  <th className="px-5 py-3">Product</th>
                  <th className="px-4 py-3 text-right">Unit Margin</th>
                  <th className="px-4 py-3 text-right">Margin %</th>
                  <th className="px-4 py-3 text-right">Units Sold</th>
                  <th className="px-5 py-3 text-right">Realized Profit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {profitabilityRows.slice(0, 10).map((row) => (
                  <tr key={row.id}>
                    <td className="px-5 py-3 font-medium text-slate-900">{row.name}</td>
                    <td className="px-4 py-3 text-right tabular-nums">
                      {formatINR(row.unitMarginPaise)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Badge variant={row.marginPct >= 20 ? 'emerald' : 'amber'}>
                        {row.marginPct}%
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums">{row.unitsSold}</td>
                    <td className="px-5 py-3 text-right tabular-nums font-semibold text-emerald-700">
                      {formatINR(row.realizedProfitPaise)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>

        <Card className="lg:col-span-4">
          <CardHeader className="flex flex-row items-center gap-2">
            <PackageX className="h-4 w-4 text-amber-600" />
            <CardTitle>Unsold Inventory (30d)</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {deadStock.length === 0 ? (
              <p className="text-xs text-slate-500">No stagnant inventory found.</p>
            ) : (
              deadStock.slice(0, 8).map((d) => (
                <div key={d.productId} className="flex justify-between text-xs border-b border-slate-50 pb-2">
                  <span className="font-medium text-slate-800">{d.name}</span>
                  <Badge variant="amber">{d.currentStock} unsold</Badge>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

'use client';

import * as React from 'react';
import {
  Sparkles,
  HeartPulse,
  TrendingUp,
  Boxes,
  Users,
  FileBarChart2,
  ScanLine,
  Check,
  X,
  Activity,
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
import type { BusinessHealthReport } from '@/lib/ai/health-score';
import type { ForecastPoint, ProductDemandForecast } from '@/lib/ai/forecasting';
import type { SmartInventoryItem } from '@/lib/ai/smart-inventory';
import type { CustomerIntelRow } from '@/lib/ai/customer-intelligence';
import type { DailyBusinessReportData } from '@/lib/ai/daily-report';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/components/ui/toast';
import { CopilotPanel } from '@/components/intelligence/copilot-panel';
import { InvoiceScannerPanel } from '@/components/intelligence/invoice-scanner-panel';

interface SavedRecommendation {
  id: string;
  category: string;
  title: string;
  summary: string;
  status: 'pending' | 'approved' | 'rejected';
  payload_json: Record<string, unknown>;
}

export interface IntelligenceDataPayload {
  geminiConfigured: boolean;
  healthScore: BusinessHealthReport;
  forecast: {
    trendDirection: string;
    trendPct: number;
    avgDailyPaise: number;
    dailyPredictions: ForecastPoint[];
    weeklyPredictions: ForecastPoint[];
    monthlyPredictions: ForecastPoint[];
    productForecasts: ProductDemandForecast[];
    disclaimer: string;
  };
  smartInventory: {
    reorderRecommendations: SmartInventoryItem[];
    fastMoving: SmartInventoryItem[];
    deadStock: SmartInventoryItem[];
  };
  customerIntelligence: {
    mostValuable: CustomerIntelRow[];
    inactive: CustomerIntelRow[];
    repeatCustomers: CustomerIntelRow[];
    pendingPayments: CustomerIntelRow[];
  };
  dailyReport: DailyBusinessReportData;
  savedRecommendations: SavedRecommendation[];
}

type IntelTab =
  | 'copilot'
  | 'forecast'
  | 'inventory'
  | 'scanner'
  | 'health'
  | 'customers'
  | 'daily';

export function IntelligenceClient({
  initialData,
  initialTab,
}: {
  initialData: IntelligenceDataPayload;
  initialTab?: string;
}) {
  const { toast } = useToast();
  const validTabs: IntelTab[] = ['copilot', 'forecast', 'inventory', 'scanner', 'health', 'customers', 'daily'];
  const resolvedInitialTab: IntelTab =
    initialTab && validTabs.includes(initialTab as IntelTab)
      ? (initialTab as IntelTab)
      : 'copilot';
  const [tab, setTab] = React.useState<IntelTab>(resolvedInitialTab);
  const [forecastHorizon, setForecastHorizon] = React.useState<'daily' | 'weekly' | 'monthly'>('daily');
  const [savedRecs, setSavedRecs] = React.useState<SavedRecommendation[]>(
    initialData.savedRecommendations
  );
  const [syncingRecs, setSyncingRecs] = React.useState(false);
  const [aiPing, setAiPing] = React.useState<{
    checking: boolean;
    result?: { connected: boolean; model: string; latencyMs: number; storageMode: string };
    error?: string;
  }>({ checking: false });

  async function verifyLiveAi() {
    setAiPing({ checking: true });
    try {
      const res = await fetch('/api/ai/status', { method: 'POST' });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setAiPing({ checking: false, error: json.error || 'AI verification failed' });
        return;
      }
      setAiPing({ checking: false, result: json.data });
      toast({
        title: `Live AI Verified (${json.data.model})`,
        description: `Responded in ${json.data.latencyMs}ms · Backend: ${json.data.storageMode}`,
        type: 'success',
      });
    } catch (err) {
      setAiPing({
        checking: false,
        error: err instanceof Error ? err.message : 'Network error',
      });
    }
  }

  const forecastSeries = React.useMemo(() => {
    const src =
      forecastHorizon === 'daily'
        ? initialData.forecast.dailyPredictions
        : forecastHorizon === 'weekly'
        ? initialData.forecast.weeklyPredictions
        : initialData.forecast.monthlyPredictions;

    return src.map((p) => ({
      label: p.label,
      Estimate: Math.round(p.estimatePaise / 100),
      Low: Math.round(p.lowPaise / 100),
      High: Math.round(p.highPaise / 100),
    }));
  }, [forecastHorizon, initialData.forecast]);

  async function syncReorderQueue() {
    setSyncingRecs(true);
    try {
      const items = initialData.smartInventory.reorderRecommendations.map((r) => ({
        productId: r.productId,
        title: `Reorder ${r.recommendedOrderQty} units of ${r.name}`,
        summary: `Stock: ${r.currentStock}, Velocity: ${r.dailyVelocity}/day, Est. cost ${formatINR(
          r.estimatedOrderCostPaise
        )}`,
        payload: r as unknown as Record<string, unknown>,
      }));
      const res = await fetch('/api/ai/recommendations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'sync_reorder', items }),
      });
      const json = await res.json();
      if (json.ok) {
        toast({ title: 'Purchase recommendations queued', type: 'success' });
        if (json.data.recommendations) {
          setSavedRecs((prev) => [...json.data.recommendations, ...prev]);
        }
      }
    } finally {
      setSyncingRecs(false);
    }
  }

  async function actOnRecommendation(id: string, status: 'approved' | 'rejected') {
    const res = await fetch('/api/ai/recommendations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'update_status', recommendationId: id, status }),
    });
    const json = await res.json();
    if (json.ok) {
      setSavedRecs((prev) =>
        prev.map((r) => (r.id === id ? { ...r, status } : r))
      );
      toast({
        title: status === 'approved' ? 'Purchase recommendation approved' : 'Recommendation rejected',
        type: status === 'approved' ? 'success' : 'info',
      });
    }
  }

  const tabs: Array<{ key: IntelTab; label: string; icon: React.ElementType }> = [
    { key: 'copilot', label: 'AI Copilot & Voice', icon: Sparkles },
    { key: 'health', label: 'Health Score', icon: HeartPulse },
    { key: 'forecast', label: 'Sales Forecast', icon: TrendingUp },
    { key: 'inventory', label: 'Smart Inventory', icon: Boxes },
    { key: 'scanner', label: 'Invoice Scanner', icon: ScanLine },
    { key: 'customers', label: 'Customer Intel', icon: Users },
    { key: 'daily', label: 'Daily Report', icon: FileBarChart2 },
  ];

  const { healthScore, dailyReport, customerIntelligence, smartInventory, forecast } =
    initialData;

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-950">
              BizOS Intelligence
            </h1>
            <Badge variant="emerald">AI Hub</Badge>
          </div>
          <p className="text-sm text-slate-500 mt-0.5">
            AI Business Copilot, deterministic health scoring, forecasting, smart inventory, and Gemini Vision scanning.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="rounded-xl border border-slate-200/90 bg-white px-3.5 py-2 flex items-center gap-2.5 shadow-2xs">
            <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
            <span className="text-xs font-semibold text-slate-700">
              {aiPing.result
                ? `${aiPing.result.model} · ${aiPing.result.latencyMs}ms`
                : initialData.geminiConfigured
                ? 'Gemini AI Connected'
                : 'Gemini Key Needed'}
            </span>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={verifyLiveAi}
              disabled={aiPing.checking}
              className="h-7 px-2.5 text-[11px]"
            >
              <Activity className="h-3 w-3 text-emerald-600" />
              {aiPing.checking ? 'Testing...' : 'Verify Live AI'}
            </Button>
          </div>

          <div className="rounded-xl border border-slate-200/90 bg-white px-4 py-2 flex items-center gap-3 shadow-2xs">
            <span className="text-xs text-slate-500">Health Score</span>
            <span className="text-lg font-extrabold text-emerald-600 tabular-nums">
              {healthScore.overallScore}/100
            </span>
            <Badge variant="emerald">{healthScore.grade}</Badge>
          </div>
        </div>
      </div>

      {aiPing.error && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-900">
          {aiPing.error}
        </div>
      )}

      {/* Sub-navigation */}
      <div className="flex flex-wrap gap-2">
        {tabs.map((t) => {
          const Icon = t.icon;
          const active = tab === t.key;
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                active
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {tab === 'copilot' && (
        <CopilotPanel geminiConfigured={initialData.geminiConfigured} />
      )}

      {tab === 'scanner' && (
        <InvoiceScannerPanel geminiConfigured={initialData.geminiConfigured} />
      )}

      {tab === 'health' && (
        <div className="space-y-5">
          <Card className="bg-slate-900 text-white border-0">
            <CardContent className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <p className="text-xs uppercase tracking-wider text-emerald-400 font-semibold">
                  Deterministic Business Health Scorecard
                </p>
                <h2 className="text-3xl font-extrabold mt-1 tabular-nums">
                  {healthScore.overallScore} / 100{' '}
                  <span className="text-lg font-semibold text-emerald-300">
                    ({healthScore.grade})
                  </span>
                </h2>
                <p className="text-xs text-slate-300 mt-1">
                  Transparently computed across 5 equal 20-point financial and operational dimensions.
                </p>
              </div>
            </CardContent>
          </Card>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {healthScore.dimensions.map((d) => (
              <Card key={d.key}>
                <CardHeader className="pb-2 flex flex-row items-center justify-between">
                  <CardTitle className="text-sm">{d.label}</CardTitle>
                  <Badge variant={d.score >= 14 ? 'emerald' : d.score >= 10 ? 'amber' : 'rose'}>
                    {d.score}/{d.maxScore}
                  </Badge>
                </CardHeader>
                <CardContent className="space-y-2.5">
                  <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-emerald-600"
                      style={{ width: `${(d.score / d.maxScore) * 100}%` }}
                    />
                  </div>
                  <p className="text-xs font-semibold text-slate-700">{d.metricSummary}</p>
                  <p className="text-xs text-slate-500">{d.recommendation}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}

      {tab === 'forecast' && (
        <div className="space-y-5">
          <Card>
            <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <CardTitle>AI Sales Forecast</CardTitle>
                  <Badge variant="amber">Estimates Only</Badge>
                </div>
                <CardDescription>
                  Trend: {forecast.trendDirection} ({forecast.trendPct >= 0 ? '+' : ''}
                  {forecast.trendPct}%) · {forecast.disclaimer}
                </CardDescription>
              </div>
              <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1">
                {(['daily', 'weekly', 'monthly'] as const).map((h) => (
                  <button
                    key={h}
                    type="button"
                    onClick={() => setForecastHorizon(h)}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold capitalize cursor-pointer ${
                      forecastHorizon === h ? 'bg-emerald-600 text-white' : 'text-slate-600'
                    }`}
                  >
                    {h}
                  </button>
                ))}
              </div>
            </CardHeader>
            <CardContent className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={forecastSeries}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748B' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748B' }} />
                  <Tooltip formatter={(v) => `₹${Number(v).toLocaleString('en-IN')}`} />
                  <Area type="monotone" dataKey="High" stroke="#94A3B8" fill="#E2E8F0" fillOpacity={0.35} />
                  <Area type="monotone" dataKey="Estimate" stroke="#059669" strokeWidth={2.5} fill="#10B981" fillOpacity={0.2} />
                  <Area type="monotone" dataKey="Low" stroke="#CBD5E1" fill="#FFFFFF" fillOpacity={0.2} />
                </AreaChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Product Demand Forecasts (Next 30 Days — Estimate)</CardTitle>
            </CardHeader>
            <CardContent className="p-0 overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="border-b border-slate-100 bg-slate-50/70 text-left text-xs text-slate-500">
                  <tr>
                    <th className="px-5 py-3">Product</th>
                    <th className="px-4 py-3 text-right">Last 30d Units</th>
                    <th className="px-4 py-3 text-right">Projected Units</th>
                    <th className="px-5 py-3 text-right">Est. Revenue</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {forecast.productForecasts.map((pf) => (
                    <tr key={pf.productName}>
                      <td className="px-5 py-3 font-medium">{pf.productName}</td>
                      <td className="px-4 py-3 text-right tabular-nums">{pf.recent30dUnits}</td>
                      <td className="px-4 py-3 text-right tabular-nums font-semibold text-emerald-700">
                        {pf.projectedNext30dUnits}
                      </td>
                      <td className="px-5 py-3 text-right tabular-nums">
                        {formatINR(pf.projectedRevenuePaise)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </div>
      )}

      {tab === 'inventory' && (
        <div className="space-y-5">
          <div className="flex items-center justify-between">
            <p className="text-sm text-slate-600">
              Velocity, predicted stock-out dates, dead stock, and approval-gated reorder plan.
            </p>
            <Button
              size="sm"
              onClick={syncReorderQueue}
              disabled={syncingRecs || smartInventory.reorderRecommendations.length === 0}
            >
              {syncingRecs ? 'Saving...' : 'Save Reorders to Approval Queue'}
            </Button>
          </div>

          {savedRecs.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>Purchase Recommendation Approvals</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2.5">
                {savedRecs.map((rec) => (
                  <div
                    key={rec.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-xl border border-slate-200 p-3"
                  >
                    <div>
                      <p className="text-sm font-semibold text-slate-900">{rec.title}</p>
                      <p className="text-xs text-slate-500">{rec.summary}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      {rec.status === 'pending' ? (
                        <>
                          <Button
                            size="sm"
                            onClick={() => actOnRecommendation(rec.id, 'approved')}
                          >
                            <Check className="h-3.5 w-3.5" /> Approve
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => actOnRecommendation(rec.id, 'rejected')}
                          >
                            <X className="h-3.5 w-3.5" /> Reject
                          </Button>
                        </>
                      ) : (
                        <Badge variant={rec.status === 'approved' ? 'emerald' : 'rose'}>
                          {rec.status}
                        </Badge>
                      )}
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <Card>
              <CardHeader>
                <CardTitle>Urgent Reorder & Stock-Out Predictions</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2.5">
                {smartInventory.reorderRecommendations.length === 0 ? (
                  <p className="text-xs text-slate-500">No urgent reorders right now.</p>
                ) : (
                  smartInventory.reorderRecommendations.map((r) => (
                    <div
                      key={r.productId}
                      className="rounded-xl border border-rose-100 bg-rose-50/40 p-3 flex items-center justify-between"
                    >
                      <div>
                        <p className="text-sm font-semibold text-slate-900">{r.name}</p>
                        <p className="text-xs text-slate-600">
                          Stock: {r.currentStock} · Velocity: {r.dailyVelocity}/day ·{' '}
                          {r.predictedStockoutDate
                            ? `Stock-out ~${r.predictedStockoutDate}`
                            : 'Below min threshold'}
                        </p>
                      </div>
                      <div className="text-right">
                        <Badge variant="rose">Order {r.recommendedOrderQty}</Badge>
                        <p className="text-[11px] text-slate-500 mt-1">
                          Est. {formatINR(r.estimatedOrderCostPaise)}
                        </p>
                      </div>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Fast Moving vs Dead Stock</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <p className="text-xs font-semibold text-emerald-700 mb-2">Fast-Moving SKUs</p>
                  <div className="space-y-1.5">
                    {smartInventory.fastMoving.slice(0, 4).map((f) => (
                      <div key={f.productId} className="flex justify-between text-xs">
                        <span className="font-medium text-slate-800">{f.name}</span>
                        <span className="text-emerald-700 font-semibold">{f.dailyVelocity} units/day</span>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="border-t border-slate-100 pt-3">
                  <p className="text-xs font-semibold text-amber-700 mb-2">
                    Dead Stock (0 sales in 30 days)
                  </p>
                  {smartInventory.deadStock.length === 0 ? (
                    <p className="text-xs text-slate-500">No dead stock detected.</p>
                  ) : (
                    <div className="space-y-1.5">
                      {smartInventory.deadStock.slice(0, 5).map((d) => (
                        <div key={d.productId} className="flex justify-between text-xs">
                          <span className="font-medium text-slate-800">{d.name}</span>
                          <Badge variant="amber">{d.currentStock} unsold</Badge>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {tab === 'customers' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <Card>
            <CardHeader>
              <CardTitle>Most Valuable Customers</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {customerIntelligence.mostValuable.map((c) => (
                <div key={c.id} className="flex items-center justify-between text-sm border-b border-slate-50 pb-2">
                  <div>
                    <p className="font-semibold text-slate-900">{c.name}</p>
                    <p className="text-xs text-slate-500">{c.invoiceCount} invoices</p>
                  </div>
                  <span className="font-bold text-emerald-700 tabular-nums">
                    {formatINR(c.totalSpentPaise)}
                  </span>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Pending Credit & Inactive Buyers</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div>
                <p className="text-xs font-semibold text-rose-600 mb-1.5">Pending Payments</p>
                {customerIntelligence.pendingPayments.length === 0 ? (
                  <p className="text-xs text-slate-500">No pending payments.</p>
                ) : (
                  customerIntelligence.pendingPayments.slice(0, 5).map((c) => (
                    <div key={c.id} className="flex justify-between text-xs py-1">
                      <span className="font-medium">{c.name}</span>
                      <span className="font-semibold text-rose-600">{formatINR(c.pendingPaise)}</span>
                    </div>
                  ))
                )}
              </div>
              <div className="border-t border-slate-100 pt-2">
                <p className="text-xs font-semibold text-amber-700 mb-1.5">
                  Inactive Customers (30+ days)
                </p>
                {customerIntelligence.inactive.length === 0 ? (
                  <p className="text-xs text-slate-500">No inactive customers flagged.</p>
                ) : (
                  customerIntelligence.inactive.slice(0, 5).map((c) => (
                    <div key={c.id} className="flex justify-between text-xs py-1">
                      <span className="font-medium">{c.name}</span>
                      <span className="text-slate-500">{c.daysSinceLastPurchase}d ago</span>
                    </div>
                  ))
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {tab === 'daily' && (
        <Card>
          <CardHeader>
            <CardTitle>Daily Business Report — {dailyReport.reportDate}</CardTitle>
            <CardDescription>
              Automated daily summary of yesterday&apos;s performance, receivables, and stock risks.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="rounded-xl border border-slate-200 p-4">
                <p className="text-xs text-slate-500">Yesterday&apos;s Sales</p>
                <p className="text-xl font-bold tabular-nums mt-1">
                  {formatINR(dailyReport.yesterdaySalesPaise)}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 p-4">
                <p className="text-xs text-slate-500">Gross Profit</p>
                <p className="text-xl font-bold text-emerald-600 tabular-nums mt-1">
                  {formatINR(dailyReport.yesterdayGrossProfitPaise)}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 p-4">
                <p className="text-xs text-slate-500">Expenses</p>
                <p className="text-xl font-bold text-amber-600 tabular-nums mt-1">
                  {formatINR(dailyReport.yesterdayExpensesPaise)}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 p-4">
                <p className="text-xs text-slate-500">Total Pending Receivables</p>
                <p className="text-xl font-bold text-rose-600 tabular-nums mt-1">
                  {formatINR(dailyReport.pendingPaymentsPaise)}
                </p>
              </div>
            </div>

            <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                Important Business Alerts
              </p>
              <ul className="list-disc pl-5 text-sm text-slate-700 space-y-1">
                {dailyReport.alerts.map((a, idx) => (
                  <li key={idx}>{a}</li>
                ))}
              </ul>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

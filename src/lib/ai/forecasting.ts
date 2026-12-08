import {
  buildDailySeries,
  type ExpenseMetricInput,
  type InvoiceItemMetricInput,
  type InvoiceMetricInput,
} from '@/lib/analytics/business-metrics';

export interface ForecastPoint {
  label: string;
  estimatePaise: number;
  lowPaise: number;
  highPaise: number;
  isEstimate: true;
}

export interface ProductDemandForecast {
  productName: string;
  recent30dUnits: number;
  projectedNext30dUnits: number;
  projectedRevenuePaise: number;
}

export function generateSalesForecast(
  invoices: InvoiceMetricInput[],
  invoiceItems: InvoiceItemMetricInput[],
  expenses: ExpenseMetricInput[],
  now = new Date()
) {
  const history30 = buildDailySeries(invoices, expenses, 30, now);
  const dailyValues = history30.map((p) => p.salesPaise);

  const avgDaily =
    dailyValues.length > 0
      ? Math.round(dailyValues.reduce((a, b) => a + b, 0) / dailyValues.length)
      : 0;

  // Compare last 7 days vs prior 23 days for short-term momentum
  const last7 = dailyValues.slice(-7);
  const prev23 = dailyValues.slice(0, -7);
  const avgLast7 =
    last7.length > 0 ? last7.reduce((a, b) => a + b, 0) / last7.length : avgDaily;
  const avgPrev23 =
    prev23.length > 0 ? prev23.reduce((a, b) => a + b, 0) / prev23.length : avgDaily;

  const rawTrend = avgPrev23 > 0 ? (avgLast7 - avgPrev23) / avgPrev23 : 0;
  const boundedTrend = Math.max(-0.25, Math.min(0.25, rawTrend));

  // Standard deviation for confidence interval
  const variance =
    dailyValues.length > 1
      ? dailyValues.reduce((acc, v) => acc + Math.pow(v - avgDaily, 2), 0) /
        dailyValues.length
      : 0;
  const stdDev = Math.round(Math.sqrt(variance));
  const halfBand = Math.max(Math.round(avgDaily * 0.15), Math.round(stdDev * 0.65));

  // Daily predictions (next 7 days)
  const dailyPredictions: ForecastPoint[] = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(now);
    d.setDate(d.getDate() + i + 1);
    const dayOfWeek = d.getDay();
    // Mild weekend uplift (Fri/Sat/Sun) typical in Indian retail & dining
    const weekendFactor = dayOfWeek === 0 || dayOfWeek === 6 ? 1.08 : 0.98;
    const est = Math.max(
      0,
      Math.round(avgLast7 * (1 + (boundedTrend * (i + 1)) / 14) * weekendFactor)
    );
    return {
      label: d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' }),
      estimatePaise: est,
      lowPaise: Math.max(0, est - halfBand),
      highPaise: est + halfBand,
      isEstimate: true,
    };
  });

  // Weekly predictions (next 4 weeks)
  const weeklyBase = Math.round(avgLast7 * 7);
  const weeklyPredictions: ForecastPoint[] = Array.from({ length: 4 }, (_, i) => {
    const est = Math.max(0, Math.round(weeklyBase * (1 + (boundedTrend * (i + 1)) / 4)));
    const band = Math.round(halfBand * Math.sqrt(7) * (1 + i * 0.12));
    return {
      label: `Week +${i + 1}`,
      estimatePaise: est,
      lowPaise: Math.max(0, est - band),
      highPaise: est + band,
      isEstimate: true,
    };
  });

  // Monthly predictions (next 3 months)
  const monthlyBase = Math.round(avgDaily * 30);
  const monthlyPredictions: ForecastPoint[] = Array.from({ length: 3 }, (_, i) => {
    const d = new Date(now);
    d.setMonth(d.getMonth() + i + 1);
    const est = Math.max(0, Math.round(monthlyBase * (1 + (boundedTrend * (i + 1)) / 3)));
    const band = Math.round(halfBand * Math.sqrt(30) * (1 + i * 0.15));
    return {
      label: d.toLocaleDateString('en-IN', { month: 'short', year: 'numeric' }),
      estimatePaise: est,
      lowPaise: Math.max(0, est - band),
      highPaise: est + band,
      isEstimate: true,
    };
  });

  // Product demand forecast (based on 30d velocity)
  const cutoff30 = new Date(now);
  cutoff30.setDate(cutoff30.getDate() - 30);
  const cutoffIso = cutoff30.toISOString().slice(0, 10);
  const recentIds = new Set(
    invoices
      .filter((i) => i.status !== 'cancelled' && i.issued_at.slice(0, 10) >= cutoffIso)
      .map((i) => i.id)
  );

  const prodMap = new Map<string, { name: string; qty: number; revPaise: number }>();
  for (const item of invoiceItems) {
    if (!recentIds.has(item.invoice_id)) continue;
    const key = item.product_id || item.description;
    const curr = prodMap.get(key) ?? { name: item.description, qty: 0, revPaise: 0 };
    curr.qty += Number(item.quantity);
    curr.revPaise += Number(item.line_total_paise);
    prodMap.set(key, curr);
  }

  const productForecasts: ProductDemandForecast[] = Array.from(prodMap.values())
    .map((p) => ({
      productName: p.name,
      recent30dUnits: Number(p.qty.toFixed(1)),
      projectedNext30dUnits: Math.max(1, Math.round(p.qty * (1 + boundedTrend))),
      projectedRevenuePaise: Math.round(p.revPaise * (1 + boundedTrend)),
    }))
    .sort((a, b) => b.projectedRevenuePaise - a.projectedRevenuePaise)
    .slice(0, 8);

  const trendDirection =
    boundedTrend > 0.04 ? 'Upward' : boundedTrend < -0.04 ? 'Downward' : 'Steady';

  return {
    trendDirection,
    trendPct: Math.round(boundedTrend * 100),
    avgDailyPaise: avgDaily,
    dailyPredictions,
    weeklyPredictions,
    monthlyPredictions,
    productForecasts,
    disclaimer:
      'All forecasted figures are statistical estimates derived from your historical sales velocity and recent 7-day trend.',
  };
}

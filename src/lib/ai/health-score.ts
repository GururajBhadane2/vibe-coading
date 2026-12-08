export interface HealthDimension {
  key: 'sales_growth' | 'profit_margins' | 'inventory_turnover' | 'pending_payments' | 'expense_management';
  label: string;
  score: number;
  maxScore: 20;
  metricSummary: string;
  recommendation: string;
}

export interface BusinessHealthReport {
  overallScore: number;
  grade: 'Excellent' | 'Good' | 'Fair' | 'Needs Attention';
  dimensions: HealthDimension[];
  calculatedAt: string;
}

/**
 * Deterministic, transparent 0-100 Business Health Score across 5 equal 20-point pillars.
 */
export function computeBusinessHealthScore(params: {
  summary30d: {
    revenuePaise: number;
    grossMarginBps: number;
    netMarginBps: number;
    expensesPaise: number;
    pendingReceivablePaise: number;
    deltas: { salesPct: number };
  };
  products: Array<{ stock_quantity: number; min_stock: number; is_service: boolean }>;
  deadStockCount: number;
}): BusinessHealthReport {
  const { summary30d, products, deadStockCount } = params;

  // 1. Sales Growth (20 pts): -20% => 4, 0% => 12, +20%+ => 20
  const growthPct = summary30d.deltas.salesPct;
  const salesGrowthScore =
    summary30d.revenuePaise === 0
      ? 6
      : Math.max(2, Math.min(20, Math.round(12 + (growthPct / 20) * 8)));

  // 2. Profit Margins (20 pts): Net margin 0% => 6, 10% => 13, 25%+ => 20
  const netMarginPct = summary30d.netMarginBps / 100;
  const marginScore =
    summary30d.revenuePaise === 0
      ? 8
      : Math.max(2, Math.min(20, Math.round(6 + (netMarginPct / 25) * 14)));

  // 3. Inventory Turnover & Stock Health (20 pts)
  const trackedProducts = products.filter((p) => !p.is_service);
  const lowStockCount = trackedProducts.filter(
    (p) => Number(p.stock_quantity) <= Number(p.min_stock)
  ).length;
  const issueRatio =
    trackedProducts.length > 0
      ? (lowStockCount + deadStockCount * 0.7) / trackedProducts.length
      : 0;
  const inventoryScore = Math.max(4, Math.min(20, Math.round(20 - issueRatio * 16)));

  // 4. Pending Payments Control (20 pts): Receivables / 30d Revenue
  const receivableRatio =
    summary30d.revenuePaise > 0
      ? summary30d.pendingReceivablePaise / summary30d.revenuePaise
      : summary30d.pendingReceivablePaise > 0
      ? 0.5
      : 0;
  const paymentScore = Math.max(2, Math.min(20, Math.round(20 - receivableRatio * 22)));

  // 5. Expense Management (20 pts): Expenses / Revenue ratio (<=25% => 20, 60% => 8, >=85% => 2)
  const expRatio =
    summary30d.revenuePaise > 0
      ? summary30d.expensesPaise / summary30d.revenuePaise
      : summary30d.expensesPaise > 0
      ? 0.7
      : 0.15;
  const expenseScore = Math.max(2, Math.min(20, Math.round(24 - expRatio * 26)));

  const dimensions: HealthDimension[] = [
    {
      key: 'sales_growth',
      label: 'Sales Growth',
      score: salesGrowthScore,
      maxScore: 20,
      metricSummary: `${growthPct >= 0 ? '+' : ''}${growthPct}% vs previous 30 days`,
      recommendation:
        salesGrowthScore >= 14
          ? 'Maintain momentum with repeat-customer bundles.'
          : 'Launch weekend offers or follow up with inactive buyers to lift top-line sales.',
    },
    {
      key: 'profit_margins',
      label: 'Profit Margins',
      score: marginScore,
      maxScore: 20,
      metricSummary: `Net margin ${netMarginPct.toFixed(1)}% (Gross ${(summary30d.grossMarginBps / 100).toFixed(1)}%)`,
      recommendation:
        marginScore >= 14
          ? 'Margins are healthy. Focus on high-margin SKUs.'
          : 'Review supplier unit costs and reduce blanket invoice discounts.',
    },
    {
      key: 'inventory_turnover',
      label: 'Inventory Turnover',
      score: inventoryScore,
      maxScore: 20,
      metricSummary: `${lowStockCount} low-stock, ${deadStockCount} dead-stock SKUs`,
      recommendation:
        inventoryScore >= 14
          ? 'Stock levels are well balanced.'
          : 'Reorder fast movers before stock-out and discount stagnant items.',
    },
    {
      key: 'pending_payments',
      label: 'Pending Payments',
      score: paymentScore,
      maxScore: 20,
      metricSummary: `${Math.round(receivableRatio * 100)}% of 30d revenue in credit`,
      recommendation:
        paymentScore >= 15
          ? 'Collections discipline is strong.'
          : 'Send UPI payment reminders for overdue credit invoices above 7 days.',
    },
    {
      key: 'expense_management',
      label: 'Expense Management',
      score: expenseScore,
      maxScore: 20,
      metricSummary: `Operating expenses at ${Math.round(expRatio * 100)}% of revenue`,
      recommendation:
        expenseScore >= 14
          ? 'Operating overhead is under tight control.'
          : 'Audit top expense categories and trim discretionary spend.',
    },
  ];

  const overallScore = dimensions.reduce((s, d) => s + d.score, 0);
  const grade =
    overallScore >= 80
      ? 'Excellent'
      : overallScore >= 65
      ? 'Good'
      : overallScore >= 45
      ? 'Fair'
      : 'Needs Attention';

  return {
    overallScore,
    grade,
    dimensions,
    calculatedAt: new Date().toISOString(),
  };
}

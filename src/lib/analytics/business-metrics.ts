import { calculateProfitMetrics } from '@/lib/money';

export interface InvoiceMetricInput {
  id: string;
  invoice_number: string;
  status: string;
  subtotal_paise: number;
  tax_paise: number;
  discount_paise: number;
  total_paise: number;
  paid_paise: number;
  balance_paise: number;
  issued_at: string;
  customer_id: string | null;
  customer?: { name: string } | null;
}

export interface InvoiceItemMetricInput {
  invoice_id: string;
  product_id: string | null;
  description: string;
  quantity: number;
  cost_price_paise: number;
  line_total_paise: number;
  gst_rate_bps: number;
  tax_paise: number;
}

export interface ExpenseMetricInput {
  id: string;
  category: string;
  amount_paise: number;
  expense_date: string;
}

export interface DailySeriesPoint {
  date: string;
  label: string;
  salesPaise: number;
  expensesPaise: number;
  profitPaise: number;
}

export function buildDailySeries(
  invoices: InvoiceMetricInput[],
  expenses: ExpenseMetricInput[],
  days: number,
  now = new Date()
): DailySeriesPoint[] {
  const activeInvoices = invoices.filter((i) => i.status !== 'cancelled');
  const map = new Map<string, { salesPaise: number; expensesPaise: number }>();

  for (let offset = days - 1; offset >= 0; offset--) {
    const d = new Date(now);
    d.setDate(d.getDate() - offset);
    const key = d.toISOString().slice(0, 10);
    map.set(key, { salesPaise: 0, expensesPaise: 0 });
  }

  for (const inv of activeInvoices) {
    const day = inv.issued_at.slice(0, 10);
    const entry = map.get(day);
    if (entry) entry.salesPaise += Number(inv.total_paise);
  }

  for (const exp of expenses) {
    const day = exp.expense_date.slice(0, 10);
    const entry = map.get(day);
    if (entry) entry.expensesPaise += Number(exp.amount_paise);
  }

  return Array.from(map.entries()).map(([date, val]) => {
    const d = new Date(`${date}T00:00:00`);
    const label = d.toLocaleDateString('en-IN', {
      month: 'short',
      day: 'numeric',
    });
    return {
      date,
      label,
      salesPaise: val.salesPaise,
      expensesPaise: val.expensesPaise,
      profitPaise: val.salesPaise - val.expensesPaise,
    };
  });
}

export function summarizeBusinessFinancials(
  invoices: InvoiceMetricInput[],
  items: InvoiceItemMetricInput[],
  expenses: ExpenseMetricInput[],
  days = 30,
  now = new Date()
) {
  const cutoff = new Date(now);
  cutoff.setDate(cutoff.getDate() - days);
  const cutoffIso = cutoff.toISOString().slice(0, 10);

  const prevCutoff = new Date(cutoff);
  prevCutoff.setDate(prevCutoff.getDate() - days);
  const prevCutoffIso = prevCutoff.toISOString().slice(0, 10);

  const activeInvoices = invoices.filter((i) => i.status !== 'cancelled');
  const periodInvoices = activeInvoices.filter((i) => i.issued_at.slice(0, 10) >= cutoffIso);
  const prevInvoices = activeInvoices.filter(
    (i) => i.issued_at.slice(0, 10) >= prevCutoffIso && i.issued_at.slice(0, 10) < cutoffIso
  );

  const periodIds = new Set(periodInvoices.map((i) => i.id));
  const prevIds = new Set(prevInvoices.map((i) => i.id));

  const periodExpenses = expenses.filter((e) => e.expense_date >= cutoffIso);
  const prevExpenses = expenses.filter(
    (e) => e.expense_date >= prevCutoffIso && e.expense_date < cutoffIso
  );

  const revenuePaise = periodInvoices.reduce((s, i) => s + Number(i.total_paise), 0);
  const taxCollectedPaise = periodInvoices.reduce((s, i) => s + Number(i.tax_paise), 0);
  const netSalesExclTaxPaise = revenuePaise - taxCollectedPaise;

  const cogsPaise = items
    .filter((it) => periodIds.has(it.invoice_id))
    .reduce((s, it) => s + Math.round(Number(it.quantity) * Number(it.cost_price_paise)), 0);

  const expensesPaise = periodExpenses.reduce((s, e) => s + Number(e.amount_paise), 0);
  const profit = calculateProfitMetrics(netSalesExclTaxPaise, cogsPaise, expensesPaise);

  // Previous period comparison
  const prevRevenuePaise = prevInvoices.reduce((s, i) => s + Number(i.total_paise), 0);
  const prevTaxPaise = prevInvoices.reduce((s, i) => s + Number(i.tax_paise), 0);
  const prevCogsPaise = items
    .filter((it) => prevIds.has(it.invoice_id))
    .reduce((s, it) => s + Math.round(Number(it.quantity) * Number(it.cost_price_paise)), 0);
  const prevExpensesPaise = prevExpenses.reduce((s, e) => s + Number(e.amount_paise), 0);
  const prevProfit = calculateProfitMetrics(
    prevRevenuePaise - prevTaxPaise,
    prevCogsPaise,
    prevExpensesPaise
  );

  const pendingReceivablePaise = activeInvoices.reduce(
    (s, i) => s + Number(i.balance_paise),
    0
  );

  const pctChange = (curr: number, prev: number) => {
    if (prev === 0) return curr > 0 ? 100 : 0;
    return Math.round(((curr - prev) / Math.abs(prev)) * 100);
  };

  return {
    revenuePaise,
    taxCollectedPaise,
    cogsPaise,
    expensesPaise,
    grossProfitPaise: profit.grossProfitPaise,
    netProfitPaise: profit.netProfitPaise,
    grossMarginBps: profit.grossMarginBps,
    netMarginBps: profit.netMarginBps,
    pendingReceivablePaise,
    invoiceCount: periodInvoices.length,
    deltas: {
      salesPct: pctChange(revenuePaise, prevRevenuePaise),
      grossProfitPct: pctChange(profit.grossProfitPaise, prevProfit.grossProfitPaise),
      expensesPct: pctChange(expensesPaise, prevExpensesPaise),
      netProfitPct: pctChange(profit.netProfitPaise, prevProfit.netProfitPaise),
    },
  };
}

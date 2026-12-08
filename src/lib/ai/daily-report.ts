import type {
  ExpenseMetricInput,
  InvoiceItemMetricInput,
  InvoiceMetricInput,
} from '@/lib/analytics/business-metrics';
import { formatINR } from '@/lib/money';

export interface DailyBusinessReportData {
  reportDate: string;
  yesterdaySalesPaise: number;
  yesterdayGrossProfitPaise: number;
  yesterdayExpensesPaise: number;
  pendingPaymentsPaise: number;
  lowStockProducts: Array<{ id: string; name: string; stockQuantity: number; minStock: number }>;
  alerts: string[];
}

export function generateDailyBusinessReport(
  invoices: InvoiceMetricInput[],
  invoiceItems: InvoiceItemMetricInput[],
  expenses: ExpenseMetricInput[],
  products: Array<{ id: string; name: string; stock_quantity: number; min_stock: number; is_service: boolean }>,
  now = new Date()
): DailyBusinessReportData {
  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  const yIso = yesterday.toISOString().slice(0, 10);

  const activeInvoices = invoices.filter((i) => i.status !== 'cancelled');
  const yInvoices = activeInvoices.filter((i) => i.issued_at.slice(0, 10) === yIso);
  const yIds = new Set(yInvoices.map((i) => i.id));

  const yesterdaySalesPaise = yInvoices.reduce((s, i) => s + Number(i.total_paise), 0);
  const yTaxPaise = yInvoices.reduce((s, i) => s + Number(i.tax_paise), 0);
  const yCogsPaise = invoiceItems
    .filter((it) => yIds.has(it.invoice_id))
    .reduce((s, it) => s + Math.round(Number(it.quantity) * Number(it.cost_price_paise)), 0);

  const yesterdayGrossProfitPaise = yesterdaySalesPaise - yTaxPaise - yCogsPaise;

  const yesterdayExpensesPaise = expenses
    .filter((e) => e.expense_date === yIso)
    .reduce((s, e) => s + Number(e.amount_paise), 0);

  const pendingPaymentsPaise = activeInvoices.reduce(
    (s, i) => s + Number(i.balance_paise),
    0
  );

  const lowStockProducts = products
    .filter((p) => !p.is_service && Number(p.stock_quantity) <= Number(p.min_stock))
    .map((p) => ({
      id: p.id,
      name: p.name,
      stockQuantity: Number(p.stock_quantity),
      minStock: Number(p.min_stock),
    }));

  const alerts: string[] = [];
  if (lowStockProducts.length > 0) {
    alerts.push(
      `${lowStockProducts.length} product(s) are at or below minimum stock (${lowStockProducts
        .slice(0, 3)
        .map((p) => p.name)
        .join(', ')}).`
    );
  }
  if (pendingPaymentsPaise > 0) {
    alerts.push(`${formatINR(pendingPaymentsPaise)} in pending customer credit awaits collection.`);
  }
  if (yesterdayExpensesPaise > yesterdaySalesPaise && yesterdayExpensesPaise > 0) {
    alerts.push(`Yesterday's expenses (${formatINR(yesterdayExpensesPaise)}) exceeded sales.`);
  }
  if (alerts.length === 0) {
    alerts.push('Operations are running smoothly with no urgent alerts.');
  }

  return {
    reportDate: yIso,
    yesterdaySalesPaise,
    yesterdayGrossProfitPaise,
    yesterdayExpensesPaise,
    pendingPaymentsPaise,
    lowStockProducts,
    alerts,
  };
}

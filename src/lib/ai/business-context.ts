import { createSupabaseServerClient } from '@/lib/supabase/server';
import { formatINR } from '@/lib/money';
import { summarizeBusinessFinancials } from '@/lib/analytics/business-metrics';
import { analyzeSmartInventory } from '@/lib/ai/smart-inventory';
import { analyzeCustomers } from '@/lib/ai/customer-intelligence';
import { computeBusinessHealthScore } from '@/lib/ai/health-score';

/**
 * Retrieves an authorized, strictly business-scoped financial & operational snapshot.
 * Every query is pinned to the authenticated user's active businessId.
 */
export async function getAuthorizedBusinessSnapshot(businessId: string) {
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    throw new Error('Supabase client unavailable');
  }

  const [
    { data: business },
    { data: products },
    { data: customers },
    { data: invoices },
    { data: invoiceItems },
    { data: expenses },
    { data: suppliers },
    { data: supplierInvoices },
  ] = await Promise.all([
    supabase.from('businesses').select('id, name, business_type, state, currency').eq('id', businessId).single(),
    supabase
      .from('products')
      .select('id, name, sku, unit, cost_price_paise, selling_price_paise, gst_rate_bps, stock_quantity, min_stock, is_service, supplier_id')
      .eq('business_id', businessId)
      .eq('is_active', true),
    supabase.from('customers').select('id, name, phone, email').eq('business_id', businessId),
    supabase
      .from('invoices')
      .select('id, invoice_number, status, subtotal_paise, tax_paise, discount_paise, total_paise, paid_paise, balance_paise, issued_at, due_date, customer_id, customer:customers(name)')
      .eq('business_id', businessId)
      .order('issued_at', { ascending: false })
      .limit(1000),
    supabase
      .from('invoice_items')
      .select('invoice_id, product_id, description, quantity, cost_price_paise, line_total_paise, gst_rate_bps, tax_paise')
      .eq('business_id', businessId)
      .limit(3000),
    supabase
      .from('expenses')
      .select('id, category, amount_paise, expense_date, description')
      .eq('business_id', businessId)
      .order('expense_date', { ascending: false })
      .limit(1000),
    supabase.from('suppliers').select('id, name, lead_time_days').eq('business_id', businessId),
    supabase
      .from('supplier_invoices')
      .select('id, invoice_number, total_paise, balance_paise, due_date, status')
      .eq('business_id', businessId),
  ]);

  const invList = (invoices ?? []) as unknown as Array<{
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
    due_date: string | null;
    customer_id: string | null;
    customer?: { name: string } | null;
  }>;

  const itemList = invoiceItems ?? [];
  const expList = expenses ?? [];
  const prodList = products ?? [];
  const custList = customers ?? [];
  const supList = suppliers ?? [];

  const summary30d = summarizeBusinessFinancials(invList, itemList, expList, 30);
  const summary7d = summarizeBusinessFinancials(invList, itemList, expList, 7);
  const inventoryIntel = analyzeSmartInventory(prodList, invList, itemList, supList);
  const customerIntel = analyzeCustomers(custList, invList);
  const healthScore = computeBusinessHealthScore({
    summary30d,
    products: prodList,
    deadStockCount: inventoryIntel.deadStock.length,
  });

  // Expense categories breakdown (30d)
  const cutoff30 = new Date();
  cutoff30.setDate(cutoff30.getDate() - 30);
  const cutoffIso = cutoff30.toISOString().slice(0, 10);

  const expenseBreakdown = Object.entries(
    expList
      .filter((e) => e.expense_date >= cutoffIso)
      .reduce<Record<string, number>>((acc, e) => {
        acc[e.category] = (acc[e.category] ?? 0) + Number(e.amount_paise);
        return acc;
      }, {})
  ).map(([category, amountPaise]) => ({
    category,
    amountFormatted: formatINR(amountPaise),
    amountPaise,
  }));

  return {
    business,
    products: prodList,
    customers: custList,
    invoices: invList,
    invoiceItems: itemList,
    expenses: expList,
    suppliers: supList,
    supplierInvoices: supplierInvoices ?? [],
    summary30d,
    summary7d,
    expenseBreakdown,
    inventoryIntel,
    customerIntel,
    healthScore,
  };
}

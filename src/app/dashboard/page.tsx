import { AuthenticatedShell } from '@/components/layout/authenticated-shell';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { DashboardClient } from '@/components/dashboard/dashboard-client';
import type { Product } from '@/types/database';
import type {
  ExpenseMetricInput,
  InvoiceItemMetricInput,
  InvoiceMetricInput,
} from '@/lib/analytics/business-metrics';

export default async function DashboardPage() {
  return (
    <AuthenticatedShell>
      {async (ctx) => {
        const supabase = await createSupabaseServerClient();
        const [{ data: invoices }, { data: items }, { data: expenses }, { data: products }] =
          supabase
            ? await Promise.all([
                supabase
                  .from('invoices')
                  .select('id, invoice_number, status, subtotal_paise, tax_paise, discount_paise, total_paise, paid_paise, balance_paise, issued_at, customer_id, customer:customers(name)')
                  .eq('business_id', ctx.business.id)
                  .order('issued_at', { ascending: false })
                  .limit(500),
                supabase
                  .from('invoice_items')
                  .select('invoice_id, product_id, description, quantity, cost_price_paise, line_total_paise, gst_rate_bps, tax_paise')
                  .eq('business_id', ctx.business.id)
                  .limit(2000),
                supabase
                  .from('expenses')
                  .select('id, category, amount_paise, expense_date')
                  .eq('business_id', ctx.business.id)
                  .order('expense_date', { ascending: false })
                  .limit(500),
                supabase
                  .from('products')
                  .select('*')
                  .eq('business_id', ctx.business.id)
                  .eq('is_active', true),
              ])
            : [{ data: [] }, { data: [] }, { data: [] }, { data: [] }];

        const firstName = ctx.business.owner_name.split(' ')[0] || 'Owner';

        return (
          <DashboardClient
            ownerFirstName={firstName}
            businessName={ctx.business.name}
            invoices={(invoices ?? []) as unknown as InvoiceMetricInput[]}
            invoiceItems={(items ?? []) as InvoiceItemMetricInput[]}
            expenses={(expenses ?? []) as ExpenseMetricInput[]}
            products={(products ?? []) as Product[]}
          />
        );
      }}
    </AuthenticatedShell>
  );
}

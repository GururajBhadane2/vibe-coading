import { AuthenticatedShell } from '@/components/layout/authenticated-shell';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { CustomersClient, type CustomerSummary } from '@/components/customers/customers-client';

export default async function CustomersPage() {
  return (
    <AuthenticatedShell>
      {async (ctx) => {
        const supabase = await createSupabaseServerClient();
        const [{ data: customers }, { data: invoices }] = supabase
          ? await Promise.all([
              supabase
                .from('customers')
                .select('*')
                .eq('business_id', ctx.business.id)
                .order('created_at', { ascending: false }),
              supabase
                .from('invoices')
                .select('id, customer_id, invoice_number, total_paise, paid_paise, balance_paise, status, issued_at')
                .eq('business_id', ctx.business.id)
                .neq('status', 'cancelled')
                .order('issued_at', { ascending: false }),
            ])
          : [{ data: [] }, { data: [] }];

        const enriched: CustomerSummary[] = (customers ?? []).map((c) => {
          const custInvoices = (invoices ?? []).filter((inv) => inv.customer_id === c.id);
          return {
            ...c,
            invoice_count: custInvoices.length,
            total_spent_paise: custInvoices.reduce((s, i) => s + Number(i.total_paise), 0),
            pending_paise: custInvoices.reduce((s, i) => s + Number(i.balance_paise), 0),
            recent_invoices: custInvoices.slice(0, 10),
          };
        });

        return <CustomersClient initialCustomers={enriched} />;
      }}
    </AuthenticatedShell>
  );
}

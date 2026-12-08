import { AuthenticatedShell } from '@/components/layout/authenticated-shell';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { BillingClient } from '@/components/billing/billing-client';
import type { Customer, Invoice, Product } from '@/types/database';

export default async function BillingPage() {
  return (
    <AuthenticatedShell>
      {async (ctx) => {
        const supabase = await createSupabaseServerClient();
        const [{ data: products }, { data: customers }, { data: invoices }] =
          supabase
            ? await Promise.all([
                supabase
                  .from('products')
                  .select('*')
                  .eq('business_id', ctx.business.id)
                  .eq('is_active', true)
                  .order('name'),
                supabase
                  .from('customers')
                  .select('*')
                  .eq('business_id', ctx.business.id)
                  .order('name'),
                supabase
                  .from('invoices')
                  .select('*, customer:customers(name, phone)')
                  .eq('business_id', ctx.business.id)
                  .order('issued_at', { ascending: false })
                  .limit(100),
              ])
            : [{ data: [] }, { data: [] }, { data: [] }];

        return (
          <BillingClient
            business={ctx.business}
            products={(products ?? []) as Product[]}
            customers={(customers ?? []) as Customer[]}
            initialInvoices={(invoices ?? []) as Invoice[]}
            defaultGstBps={ctx.settings?.default_gst_bps ?? 1800}
          />
        );
      }}
    </AuthenticatedShell>
  );
}

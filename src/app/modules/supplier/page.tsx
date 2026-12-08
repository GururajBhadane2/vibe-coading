import { AuthenticatedShell } from '@/components/layout/authenticated-shell';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { SupplierClient } from '@/components/modules/supplier-client';
import type { Supplier, SupplierInvoice } from '@/types/database';

export default async function SupplierModulePage() {
  return (
    <AuthenticatedShell>
      {async (ctx) => {
        const supabase = await createSupabaseServerClient();
        const [{ data: suppliers }, { data: invoices }] = supabase
          ? await Promise.all([
              supabase
                .from('suppliers')
                .select('*')
                .eq('business_id', ctx.business.id)
                .order('name'),
              supabase
                .from('supplier_invoices')
                .select('*, supplier:suppliers(name)')
                .eq('business_id', ctx.business.id)
                .order('due_date', { ascending: true }),
            ])
          : [{ data: [] }, { data: [] }];

        return (
          <SupplierClient
            initialSuppliers={(suppliers ?? []) as Supplier[]}
            initialInvoices={(invoices ?? []) as SupplierInvoice[]}
          />
        );
      }}
    </AuthenticatedShell>
  );
}

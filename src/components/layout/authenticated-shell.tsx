import * as React from 'react';
import { loadAppPageContext } from '@/lib/auth/page-context';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { getServerEnvStatus } from '@/lib/env';
import { AppShell } from '@/components/layout/app-shell';
import { SetupRequiredCard } from '@/components/layout/setup-banner';
import type { ActiveBusinessContext } from '@/lib/auth/business-guard';

export async function AuthenticatedShell({
  children,
}: {
  children: (ctx: ActiveBusinessContext) => React.ReactNode;
}) {
  const result = await loadAppPageContext();
  const env = getServerEnvStatus();

  if (result.status === 'unconfigured') {
    return (
      <div className="min-h-screen bg-[#F8FAFC] p-6 sm:p-10 max-w-3xl mx-auto flex items-center">
        <div className="w-full space-y-4">
          <h1 className="text-2xl font-bold text-slate-900">BizOS AI — Setup Required</h1>
          <SetupRequiredCard
            kind="supabase"
            title="Supabase Database & Authentication Not Connected"
            message="Configure NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, and SUPABASE_SERVICE_ROLE_KEY in .env.local, and run the migrations in supabase/migrations/ to activate authentication and multi-tenant data storage."
          />
        </div>
      </div>
    );
  }

  const { ctx } = result;
  let alertCount = 0;

  const supabase = await createSupabaseServerClient();
  if (supabase) {
    const [{ data: products }, { count: pendingInvoices }] = await Promise.all([
      supabase
        .from('products')
        .select('stock_quantity, min_stock, is_service')
        .eq('business_id', ctx.business.id)
        .eq('is_active', true),
      supabase
        .from('invoices')
        .select('id', { count: 'exact', head: true })
        .eq('business_id', ctx.business.id)
        .in('status', ['credit', 'partial']),
    ]);

    const lowStockCount = (products ?? []).filter(
      (p) => !p.is_service && Number(p.stock_quantity) <= Number(p.min_stock)
    ).length;
    alertCount = lowStockCount + (pendingInvoices ?? 0);
  }

  return (
    <AppShell
      business={ctx.business}
      businesses={ctx.businesses}
      enabledModules={ctx.enabledModules}
      userEmail={ctx.user.email}
      alertCount={alertCount}
      openMode={!env.supabaseConfigured}
    >
      {children(ctx)}
    </AppShell>
  );
}

import { AuthenticatedShell } from '@/components/layout/authenticated-shell';
import { getServerEnvStatus } from '@/lib/env';
import { getAuthorizedBusinessSnapshot } from '@/lib/ai/business-context';
import { generateSalesForecast } from '@/lib/ai/forecasting';
import { generateDailyBusinessReport } from '@/lib/ai/daily-report';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import {
  IntelligenceClient,
  type IntelligenceDataPayload,
} from '@/components/intelligence/intelligence-client';

export default async function IntelligencePage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const { tab: initialTab } = await searchParams;
  return (
    <AuthenticatedShell>
      {async (ctx) => {
        const env = getServerEnvStatus();
        const snapshot = await getAuthorizedBusinessSnapshot(ctx.business.id);
        const forecast = generateSalesForecast(
          snapshot.invoices,
          snapshot.invoiceItems,
          snapshot.expenses
        );
        const dailyReport = generateDailyBusinessReport(
          snapshot.invoices,
          snapshot.invoiceItems,
          snapshot.expenses,
          snapshot.products
        );

        const supabase = await createSupabaseServerClient();
        const { data: recommendations } = supabase
          ? await supabase
              .from('ai_recommendations')
              .select('*')
              .eq('business_id', ctx.business.id)
              .order('created_at', { ascending: false })
              .limit(30)
          : { data: [] };

        const payload: IntelligenceDataPayload = {
          geminiConfigured: env.geminiConfigured,
          healthScore: snapshot.healthScore,
          forecast,
          smartInventory: snapshot.inventoryIntel,
          customerIntelligence: snapshot.customerIntel,
          dailyReport,
          savedRecommendations: recommendations ?? [],
        };

        return <IntelligenceClient initialData={payload} initialTab={initialTab} />;
      }}
    </AuthenticatedShell>
  );
}

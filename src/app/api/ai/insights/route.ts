import { NextRequest } from 'next/server';
import { requireProtectedApi } from '@/lib/auth/request-guard';
import { getServerEnvStatus } from '@/lib/env';
import { getAuthorizedBusinessSnapshot } from '@/lib/ai/business-context';
import { generateSalesForecast } from '@/lib/ai/forecasting';
import { generateDailyBusinessReport } from '@/lib/ai/daily-report';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { handleApiError, jsonOk } from '@/lib/api-response';

export async function GET(req: NextRequest) {
  try {
    const ctx = await requireProtectedApi(req, { rateLimitKey: 'ai-insights' });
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

    return jsonOk({
      geminiConfigured: env.geminiConfigured,
      healthScore: snapshot.healthScore,
      forecast,
      smartInventory: snapshot.inventoryIntel,
      customerIntelligence: snapshot.customerIntel,
      dailyReport,
      savedRecommendations: recommendations ?? [],
    });
  } catch (err) {
    return handleApiError(err);
  }
}

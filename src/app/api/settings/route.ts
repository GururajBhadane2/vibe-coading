import { NextRequest } from 'next/server';
import { z } from 'zod';
import { requireProtectedApi } from '@/lib/auth/request-guard';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { moduleKeySchema } from '@/lib/validation/schemas';
import { handleApiError, jsonError, jsonOk } from '@/lib/api-response';

const settingsActionSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('toggle_module'),
    moduleKey: moduleKeySchema,
    enabled: z.boolean(),
  }),
  z.object({
    action: z.literal('update_settings'),
    invoicePrefix: z.string().trim().min(1).max(12),
    gstEnabled: z.boolean(),
    defaultGstBps: z.number().int().min(0).max(5000),
    lowStockDefaultMin: z.number().int().min(0).max(1000),
    dailyAiLimit: z.number().int().min(1).max(5000),
  }),
  z.object({
    action: z.literal('update_business'),
    name: z.string().trim().min(2).max(120),
    phone: z.string().trim().min(7).max(20),
    address: z.string().trim().max(300),
    state: z.string().trim().max(80),
    gstin: z.string().trim().max(15),
  }),
]);

export async function POST(req: NextRequest) {
  try {
    const ctx = await requireProtectedApi(req, { rateLimitKey: 'settings-write' });
    const supabase = await createSupabaseServerClient();
    if (!supabase) return jsonError('Supabase unavailable', 503);

    const body = await req.json();
    const parsed = settingsActionSchema.parse(body);

    if (parsed.action === 'toggle_module') {
      const { error } = await supabase.from('enabled_modules').upsert(
        {
          business_id: ctx.business.id,
          module_key: parsed.moduleKey,
          enabled: parsed.enabled,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'business_id,module_key' }
      );
      if (error) return jsonError(error.message, 400);
      return jsonOk({ moduleKey: parsed.moduleKey, enabled: parsed.enabled });
    }

    if (parsed.action === 'update_settings') {
      const { error } = await supabase
        .from('business_settings')
        .update({
          invoice_prefix: parsed.invoicePrefix,
          gst_enabled: parsed.gstEnabled,
          default_gst_bps: parsed.defaultGstBps,
          low_stock_default_min: parsed.lowStockDefaultMin,
          daily_ai_limit: parsed.dailyAiLimit,
          updated_at: new Date().toISOString(),
        })
        .eq('business_id', ctx.business.id);
      if (error) return jsonError(error.message, 400);
      return jsonOk({ updated: true });
    }

    if (parsed.action === 'update_business') {
      const { error } = await supabase
        .from('businesses')
        .update({
          name: parsed.name,
          phone: parsed.phone,
          address: parsed.address,
          state: parsed.state,
          gstin: parsed.gstin.toUpperCase(),
          updated_at: new Date().toISOString(),
        })
        .eq('id', ctx.business.id);
      if (error) return jsonError(error.message, 400);
      return jsonOk({ updated: true });
    }

    return jsonError('Invalid action', 400);
  } catch (err) {
    return handleApiError(err);
  }
}

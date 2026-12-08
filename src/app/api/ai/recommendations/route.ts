import { NextRequest } from 'next/server';
import { z } from 'zod';
import { requireProtectedApi } from '@/lib/auth/request-guard';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { handleApiError, jsonError, jsonOk } from '@/lib/api-response';

const recActionSchema = z.object({
  action: z.enum(['sync_reorder', 'update_status']),
  recommendationId: z.string().uuid().optional(),
  status: z.enum(['approved', 'rejected']).optional(),
  items: z
    .array(
      z.object({
        productId: z.string().uuid(),
        title: z.string(),
        summary: z.string(),
        payload: z.record(z.string(), z.unknown()),
      })
    )
    .optional(),
});

export async function POST(req: NextRequest) {
  try {
    const ctx = await requireProtectedApi(req, { rateLimitKey: 'ai-rec-action' });
    const supabase = await createSupabaseServerClient();
    if (!supabase) return jsonError('Supabase unavailable', 503);

    const body = await req.json();
    const parsed = recActionSchema.parse(body);

    if (parsed.action === 'update_status') {
      if (!parsed.recommendationId || !parsed.status) {
        return jsonError('recommendationId and status are required', 400);
      }

      const { data, error } = await supabase
        .from('ai_recommendations')
        .update({
          status: parsed.status,
          acted_by: ctx.user.id,
          acted_at: new Date().toISOString(),
        })
        .eq('id', parsed.recommendationId)
        .eq('business_id', ctx.business.id)
        .select()
        .single();

      if (error) return jsonError(error.message, 400);
      return jsonOk({ recommendation: data });
    }

    // Create recommendation records for smart reorder items
    const items = parsed.items ?? [];
    if (items.length === 0) {
      return jsonOk({ inserted: 0 });
    }

    const rows = items.map((it) => ({
      business_id: ctx.business.id,
      category: 'reorder' as const,
      title: it.title,
      summary: it.summary,
      payload_json: it.payload,
      status: 'pending' as const,
    }));

    const { data, error } = await supabase
      .from('ai_recommendations')
      .insert(rows)
      .select();

    if (error) return jsonError(error.message, 400);
    return jsonOk({ recommendations: data ?? [] }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}

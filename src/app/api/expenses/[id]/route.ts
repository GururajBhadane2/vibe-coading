import { NextRequest } from 'next/server';
import { requireProtectedApi } from '@/lib/auth/request-guard';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { handleApiError, jsonError, jsonOk } from '@/lib/api-response';

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const ctx = await requireProtectedApi(req, { rateLimitKey: 'expenses-write' });
    const supabase = await createSupabaseServerClient();
    if (!supabase) return jsonError('Supabase unavailable', 503);

    const { id } = await context.params;
    const { error } = await supabase
      .from('expenses')
      .delete()
      .eq('id', id)
      .eq('business_id', ctx.business.id);

    if (error) return jsonError(error.message, 400);
    return jsonOk({ deleted: true });
  } catch (err) {
    return handleApiError(err);
  }
}

import { NextRequest } from 'next/server';
import { requireProtectedApi } from '@/lib/auth/request-guard';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { customerInputSchema } from '@/lib/validation/schemas';
import { handleApiError, jsonError, jsonOk } from '@/lib/api-response';

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const ctx = await requireProtectedApi(req, { rateLimitKey: 'customers-write' });
    const supabase = await createSupabaseServerClient();
    if (!supabase) return jsonError('Supabase unavailable', 503);

    const { id } = await context.params;
    const body = await req.json();
    const parsed = customerInputSchema.partial().parse(body);

    const { data, error } = await supabase
      .from('customers')
      .update({
        ...parsed,
        updated_at: new Date().toISOString(),
      })
      .eq('id', id)
      .eq('business_id', ctx.business.id)
      .select()
      .single();

    if (error) return jsonError(error.message, 400);
    return jsonOk({ customer: data });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const ctx = await requireProtectedApi(req, { rateLimitKey: 'customers-write' });
    const supabase = await createSupabaseServerClient();
    if (!supabase) return jsonError('Supabase unavailable', 503);

    const { id } = await context.params;
    const { error } = await supabase
      .from('customers')
      .delete()
      .eq('id', id)
      .eq('business_id', ctx.business.id);

    if (error) return jsonError(error.message, 400);
    return jsonOk({ deleted: true });
  } catch (err) {
    return handleApiError(err);
  }
}

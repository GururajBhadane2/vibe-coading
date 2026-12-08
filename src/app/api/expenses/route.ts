import { NextRequest } from 'next/server';
import { requireProtectedApi } from '@/lib/auth/request-guard';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { expenseInputSchema } from '@/lib/validation/schemas';
import { handleApiError, jsonError, jsonOk } from '@/lib/api-response';

export async function GET(req: NextRequest) {
  try {
    const ctx = await requireProtectedApi(req, { rateLimitKey: 'expenses-read' });
    const supabase = await createSupabaseServerClient();
    if (!supabase) return jsonError('Supabase unavailable', 503);

    const { data, error } = await supabase
      .from('expenses')
      .select('*')
      .eq('business_id', ctx.business.id)
      .order('expense_date', { ascending: false })
      .limit(200);

    if (error) return jsonError(error.message, 400);
    return jsonOk({ expenses: data ?? [] });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const ctx = await requireProtectedApi(req, { rateLimitKey: 'expenses-write' });
    const supabase = await createSupabaseServerClient();
    if (!supabase) return jsonError('Supabase unavailable', 503);

    const body = await req.json();
    const parsed = expenseInputSchema.parse(body);

    const { data, error } = await supabase
      .from('expenses')
      .insert({
        business_id: ctx.business.id,
        category: parsed.category,
        amount_paise: parsed.amountPaise,
        expense_date: parsed.expenseDate,
        payment_method: parsed.paymentMethod,
        description: parsed.description,
        vendor_name: parsed.vendorName,
        created_by: ctx.user.id,
      })
      .select()
      .single();

    if (error) return jsonError(error.message, 400);
    return jsonOk({ expense: data }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}

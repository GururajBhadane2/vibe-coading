import { NextRequest } from 'next/server';
import { requireProtectedApi } from '@/lib/auth/request-guard';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { recordPaymentSchema } from '@/lib/validation/schemas';
import { handleApiError, jsonError, jsonOk } from '@/lib/api-response';

export async function POST(req: NextRequest) {
  try {
    const ctx = await requireProtectedApi(req, { rateLimitKey: 'payments-write' });
    const supabase = await createSupabaseServerClient();
    if (!supabase) return jsonError('Supabase unavailable', 503);

    const body = await req.json();
    const parsed = recordPaymentSchema.parse(body);

    const { data, error } = await supabase.rpc('record_invoice_payment_atomic', {
      p_business_id: ctx.business.id,
      p_invoice_id: parsed.invoiceId,
      p_amount_paise: parsed.amountPaise,
      p_method: parsed.method,
      p_reference: parsed.reference,
      p_notes: parsed.notes,
    });

    if (error) return jsonError(error.message, 400);
    return jsonOk({ result: data }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}

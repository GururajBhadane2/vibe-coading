import { NextRequest } from 'next/server';
import { z } from 'zod';
import { requireProtectedApi } from '@/lib/auth/request-guard';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { paymentMethodSchema } from '@/lib/validation/schemas';
import { handleApiError, jsonError, jsonOk } from '@/lib/api-response';

const supplierPaySchema = z.object({
  supplierInvoiceId: z.string().uuid(),
  amountPaise: z.number().int().positive(),
  method: paymentMethodSchema.default('bank_transfer'),
  reference: z.string().trim().max(120).default(''),
  notes: z.string().trim().max(300).default(''),
});

export async function POST(req: NextRequest) {
  try {
    const ctx = await requireProtectedApi(req, { rateLimitKey: 'supplier-pay-write' });
    const supabase = await createSupabaseServerClient();
    if (!supabase) return jsonError('Supabase unavailable', 503);

    const body = await req.json();
    const parsed = supplierPaySchema.parse(body);

    const { data, error } = await supabase.rpc('record_supplier_payment_atomic', {
      p_business_id: ctx.business.id,
      p_supplier_invoice_id: parsed.supplierInvoiceId,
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

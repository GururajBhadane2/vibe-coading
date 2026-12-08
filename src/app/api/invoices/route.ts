import { NextRequest } from 'next/server';
import { requireProtectedApi } from '@/lib/auth/request-guard';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { createInvoiceSchema } from '@/lib/validation/schemas';
import { calculateInvoiceTotals } from '@/lib/money';
import { handleApiError, jsonError, jsonOk } from '@/lib/api-response';

export async function GET(req: NextRequest) {
  try {
    const ctx = await requireProtectedApi(req, { rateLimitKey: 'invoices-read' });
    const supabase = await createSupabaseServerClient();
    if (!supabase) return jsonError('Supabase unavailable', 503);

    const { data: invoices, error } = await supabase
      .from('invoices')
      .select('*, customer:customers(id, name, phone, email), items:invoice_items(*)')
      .eq('business_id', ctx.business.id)
      .order('issued_at', { ascending: false })
      .limit(200);

    if (error) return jsonError(error.message, 400);
    return jsonOk({ invoices: invoices ?? [] });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const ctx = await requireProtectedApi(req, { rateLimitKey: 'invoices-write' });
    const supabase = await createSupabaseServerClient();
    if (!supabase) return jsonError('Supabase unavailable', 503);

    const body = await req.json();
    const parsed = createInvoiceSchema.parse(body);

    // Pre-validate integer-paise math on server before invoking transactional RPC
    calculateInvoiceTotals(
      parsed.items.map((item) => ({
        quantity: item.quantity,
        unitPricePaise: item.unitPricePaise,
        gstRateBps: item.gstRateBps,
        discountPaise: item.discountPaise,
      })),
      parsed.discountPaise,
      parsed.paidPaise
    );

    const rpcItems = parsed.items.map((item) => ({
      product_id: item.productId ?? null,
      description: item.description,
      quantity: item.quantity,
      unit_price_paise: item.unitPricePaise,
      gst_rate_bps: item.gstRateBps,
      discount_paise: item.discountPaise,
    }));

    const { data, error } = await supabase.rpc('create_invoice_atomic', {
      p_business_id: ctx.business.id,
      p_customer_id: parsed.customerId ?? null,
      p_source_module: parsed.sourceModule,
      p_discount_paise: parsed.discountPaise,
      p_paid_paise: parsed.paidPaise,
      p_payment_method: parsed.paymentMethod,
      p_due_date: parsed.dueDate ?? null,
      p_notes: parsed.notes,
      p_items: rpcItems,
    });

    if (error) return jsonError(error.message, 400);
    return jsonOk({ result: data }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}

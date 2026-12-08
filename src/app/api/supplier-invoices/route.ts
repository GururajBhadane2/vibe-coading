import { NextRequest } from 'next/server';
import { requireProtectedApi } from '@/lib/auth/request-guard';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { supplierInvoiceInputSchema } from '@/lib/validation/schemas';
import { handleApiError, jsonError, jsonOk } from '@/lib/api-response';

export async function POST(req: NextRequest) {
  try {
    const ctx = await requireProtectedApi(req, { rateLimitKey: 'supplier-inv-write' });
    const supabase = await createSupabaseServerClient();
    if (!supabase) return jsonError('Supabase unavailable', 503);

    const body = await req.json();
    const parsed = supplierInvoiceInputSchema.parse(body);

    const paid = Math.min(parsed.paidPaise, parsed.totalPaise);
    const balance = parsed.totalPaise - paid;
    const status = balance === 0 ? 'paid' : paid > 0 ? 'partial' : 'unpaid';

    const { data, error } = await supabase
      .from('supplier_invoices')
      .insert({
        business_id: ctx.business.id,
        supplier_id: parsed.supplierId,
        invoice_number: parsed.invoiceNumber,
        invoice_date: parsed.invoiceDate,
        due_date: parsed.dueDate,
        subtotal_paise: parsed.subtotalPaise,
        tax_paise: parsed.taxPaise,
        total_paise: parsed.totalPaise,
        paid_paise: paid,
        balance_paise: balance,
        status,
        notes: parsed.notes,
        verified_at: new Date().toISOString(),
        created_by: ctx.user.id,
      })
      .select('*, supplier:suppliers(name)')
      .single();

    if (error) return jsonError(error.message, 400);
    return jsonOk({ supplierInvoice: data }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}

import { NextRequest } from 'next/server';
import { requireProtectedApi } from '@/lib/auth/request-guard';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { supplierInputSchema } from '@/lib/validation/schemas';
import { handleApiError, jsonError, jsonOk } from '@/lib/api-response';

export async function GET(req: NextRequest) {
  try {
    const ctx = await requireProtectedApi(req, { rateLimitKey: 'suppliers-read' });
    const supabase = await createSupabaseServerClient();
    if (!supabase) return jsonError('Supabase unavailable', 503);

    const [{ data: suppliers, error }, { data: invoices }] = await Promise.all([
      supabase
        .from('suppliers')
        .select('*')
        .eq('business_id', ctx.business.id)
        .order('name'),
      supabase
        .from('supplier_invoices')
        .select('*, supplier:suppliers(name)')
        .eq('business_id', ctx.business.id)
        .order('due_date', { ascending: true }),
    ]);

    if (error) return jsonError(error.message, 400);
    return jsonOk({ suppliers: suppliers ?? [], supplierInvoices: invoices ?? [] });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const ctx = await requireProtectedApi(req, { rateLimitKey: 'suppliers-write' });
    const supabase = await createSupabaseServerClient();
    if (!supabase) return jsonError('Supabase unavailable', 503);

    const body = await req.json();
    const parsed = supplierInputSchema.parse(body);

    const { data, error } = await supabase
      .from('suppliers')
      .insert({
        business_id: ctx.business.id,
        name: parsed.name,
        contact_name: parsed.contactName,
        phone: parsed.phone,
        email: parsed.email,
        gstin: parsed.gstin,
        address: parsed.address,
        lead_time_days: parsed.leadTimeDays,
        notes: parsed.notes,
      })
      .select()
      .single();

    if (error) return jsonError(error.message, 400);
    return jsonOk({ supplier: data }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}

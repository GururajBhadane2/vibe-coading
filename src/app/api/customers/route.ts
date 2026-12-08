import { NextRequest } from 'next/server';
import { requireProtectedApi } from '@/lib/auth/request-guard';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { customerInputSchema } from '@/lib/validation/schemas';
import { handleApiError, jsonError, jsonOk } from '@/lib/api-response';

export async function GET(req: NextRequest) {
  try {
    const ctx = await requireProtectedApi(req, { rateLimitKey: 'customers-read' });
    const supabase = await createSupabaseServerClient();
    if (!supabase) return jsonError('Supabase unavailable', 503);

    const [{ data: customers, error }, { data: invoices }] = await Promise.all([
      supabase
        .from('customers')
        .select('*')
        .eq('business_id', ctx.business.id)
        .order('created_at', { ascending: false }),
      supabase
        .from('invoices')
        .select('id, customer_id, invoice_number, total_paise, paid_paise, balance_paise, status, issued_at, due_date')
        .eq('business_id', ctx.business.id)
        .neq('status', 'cancelled')
        .order('issued_at', { ascending: false }),
    ]);

    if (error) return jsonError(error.message, 400);

    const enriched = (customers ?? []).map((c) => {
      const custInvoices = (invoices ?? []).filter((inv) => inv.customer_id === c.id);
      const totalSpentPaise = custInvoices.reduce((sum, i) => sum + Number(i.total_paise), 0);
      const pendingPaise = custInvoices.reduce((sum, i) => sum + Number(i.balance_paise), 0);
      return {
        ...c,
        invoice_count: custInvoices.length,
        total_spent_paise: totalSpentPaise,
        pending_paise: pendingPaise,
        recent_invoices: custInvoices.slice(0, 10),
      };
    });

    return jsonOk({ customers: enriched });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const ctx = await requireProtectedApi(req, { rateLimitKey: 'customers-write' });
    const supabase = await createSupabaseServerClient();
    if (!supabase) return jsonError('Supabase unavailable', 503);

    const body = await req.json();
    const parsed = customerInputSchema.parse(body);

    const { data, error } = await supabase
      .from('customers')
      .insert({
        business_id: ctx.business.id,
        name: parsed.name,
        phone: parsed.phone,
        email: parsed.email,
        address: parsed.address,
        gstin: parsed.gstin,
        notes: parsed.notes,
      })
      .select()
      .single();

    if (error) return jsonError(error.message, 400);
    return jsonOk({ customer: data }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}

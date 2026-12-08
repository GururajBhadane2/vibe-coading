import { NextRequest, NextResponse } from 'next/server';
import { requireProtectedApi } from '@/lib/auth/request-guard';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { handleApiError, jsonError } from '@/lib/api-response';

export async function GET(req: NextRequest) {
  try {
    const ctx = await requireProtectedApi(req, { rateLimitKey: 'backup-export' });
    const supabase = await createSupabaseServerClient();
    if (!supabase) return jsonError('Supabase unavailable', 503);

    const [
      { data: categories },
      { data: suppliers },
      { data: products },
      { data: customers },
      { data: invoices },
      { data: invoiceItems },
      { data: expenses },
      { data: supplierInvoices },
      { data: rooms },
      { data: bookings },
      { data: restaurantTables },
    ] = await Promise.all([
      supabase.from('product_categories').select('*').eq('business_id', ctx.business.id),
      supabase.from('suppliers').select('*').eq('business_id', ctx.business.id),
      supabase.from('products').select('*').eq('business_id', ctx.business.id),
      supabase.from('customers').select('*').eq('business_id', ctx.business.id),
      supabase.from('invoices').select('*').eq('business_id', ctx.business.id),
      supabase.from('invoice_items').select('*').eq('business_id', ctx.business.id),
      supabase.from('expenses').select('*').eq('business_id', ctx.business.id),
      supabase.from('supplier_invoices').select('*').eq('business_id', ctx.business.id),
      supabase.from('rooms').select('*').eq('business_id', ctx.business.id),
      supabase.from('bookings').select('*').eq('business_id', ctx.business.id),
      supabase.from('restaurant_tables').select('*').eq('business_id', ctx.business.id),
    ]);

    const payload = {
      version: '1.0',
      exportedAt: new Date().toISOString(),
      business: {
        id: ctx.business.id,
        name: ctx.business.name,
        business_type: ctx.business.business_type,
        currency: ctx.business.currency,
      },
      categories: categories ?? [],
      suppliers: suppliers ?? [],
      products: products ?? [],
      customers: customers ?? [],
      invoices: invoices ?? [],
      invoiceItems: invoiceItems ?? [],
      expenses: expenses ?? [],
      supplierInvoices: supplierInvoices ?? [],
      rooms: rooms ?? [],
      bookings: bookings ?? [],
      restaurantTables: restaurantTables ?? [],
    };

    return new NextResponse(JSON.stringify(payload, null, 2), {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        'Content-Disposition': `attachment; filename="bizos-backup-${ctx.business.id.slice(0, 8)}.json"`,
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}

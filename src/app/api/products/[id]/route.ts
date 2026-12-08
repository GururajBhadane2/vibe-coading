import { NextRequest } from 'next/server';
import { requireProtectedApi } from '@/lib/auth/request-guard';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { productInputSchema } from '@/lib/validation/schemas';
import { handleApiError, jsonError, jsonOk } from '@/lib/api-response';

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const ctx = await requireProtectedApi(req, { rateLimitKey: 'products-write' });
    const supabase = await createSupabaseServerClient();
    if (!supabase) return jsonError('Supabase unavailable', 503);

    const { id } = await context.params;
    const body = await req.json();
    const parsed = productInputSchema.partial().parse(body);

    const updates: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (parsed.name !== undefined) updates.name = parsed.name;
    if (parsed.sku !== undefined) updates.sku = parsed.sku;
    if (parsed.categoryId !== undefined) updates.category_id = parsed.categoryId;
    if (parsed.supplierId !== undefined) updates.supplier_id = parsed.supplierId;
    if (parsed.unit !== undefined) updates.unit = parsed.unit;
    if (parsed.costPricePaise !== undefined) updates.cost_price_paise = parsed.costPricePaise;
    if (parsed.sellingPricePaise !== undefined) updates.selling_price_paise = parsed.sellingPricePaise;
    if (parsed.gstRateBps !== undefined) updates.gst_rate_bps = parsed.gstRateBps;
    if (parsed.minStock !== undefined) updates.min_stock = parsed.minStock;
    if (parsed.imageUrl !== undefined) updates.image_url = parsed.imageUrl;
    if (parsed.isService !== undefined) updates.is_service = parsed.isService;

    const { data, error } = await supabase
      .from('products')
      .update(updates)
      .eq('id', id)
      .eq('business_id', ctx.business.id)
      .select('*, category:product_categories(name), supplier:suppliers(name)')
      .single();

    if (error) return jsonError(error.message, 400);
    return jsonOk({ product: data });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const ctx = await requireProtectedApi(req, { rateLimitKey: 'products-write' });
    const supabase = await createSupabaseServerClient();
    if (!supabase) return jsonError('Supabase unavailable', 503);

    const { id } = await context.params;

    const { error } = await supabase
      .from('products')
      .update({ is_active: false, updated_at: new Date().toISOString() })
      .eq('id', id)
      .eq('business_id', ctx.business.id);

    if (error) return jsonError(error.message, 400);
    return jsonOk({ deleted: true });
  } catch (err) {
    return handleApiError(err);
  }
}

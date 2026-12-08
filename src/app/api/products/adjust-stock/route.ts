import { NextRequest } from 'next/server';
import { requireProtectedApi } from '@/lib/auth/request-guard';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { stockAdjustmentSchema } from '@/lib/validation/schemas';
import { handleApiError, jsonError, jsonOk } from '@/lib/api-response';

export async function POST(req: NextRequest) {
  try {
    const ctx = await requireProtectedApi(req, { rateLimitKey: 'stock-adjust' });
    const supabase = await createSupabaseServerClient();
    if (!supabase) return jsonError('Supabase unavailable', 503);

    const body = await req.json();
    const parsed = stockAdjustmentSchema.parse(body);

    const { data: product, error: fetchErr } = await supabase
      .from('products')
      .select('id, name, stock_quantity, is_service')
      .eq('id', parsed.productId)
      .eq('business_id', ctx.business.id)
      .single();

    if (fetchErr || !product) {
      return jsonError('Product not found in this business', 404);
    }

    if (product.is_service) {
      return jsonError('Cannot adjust inventory for a service item', 400);
    }

    const currentStock = Number(product.stock_quantity);
    const nextStock = Number((currentStock + parsed.quantityDelta).toFixed(3));

    if (nextStock < 0) {
      return jsonError(
        `Negative stock prevented: "${product.name}" has ${currentStock} available, cannot deduct ${Math.abs(parsed.quantityDelta)}.`,
        400
      );
    }

    const { data: updated, error: updateErr } = await supabase
      .from('products')
      .update({ stock_quantity: nextStock, updated_at: new Date().toISOString() })
      .eq('id', product.id)
      .eq('business_id', ctx.business.id)
      .gte('stock_quantity', parsed.quantityDelta < 0 ? Math.abs(parsed.quantityDelta) : 0)
      .select()
      .single();

    if (updateErr || !updated) {
      return jsonError(updateErr?.message ?? 'Stock update conflict, please retry.', 409);
    }

    await supabase.from('inventory_movements').insert({
      business_id: ctx.business.id,
      product_id: product.id,
      movement_type: parsed.movementType,
      quantity_delta: parsed.quantityDelta,
      balance_after: nextStock,
      reference_type: 'manual_adjustment',
      reason: parsed.reason,
      created_by: ctx.user.id,
    });

    return jsonOk({ product: updated });
  } catch (err) {
    return handleApiError(err);
  }
}

import { NextRequest } from 'next/server';
import { requireProtectedApi } from '@/lib/auth/request-guard';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { productInputSchema } from '@/lib/validation/schemas';
import { handleApiError, jsonError, jsonOk } from '@/lib/api-response';

export async function GET(req: NextRequest) {
  try {
    const ctx = await requireProtectedApi(req, { rateLimitKey: 'products-read' });
    const supabase = await createSupabaseServerClient();
    if (!supabase) return jsonError('Supabase unavailable', 503);

    const [{ data: products, error: prodErr }, { data: categories }, { data: suppliers }, { data: movements }] =
      await Promise.all([
        supabase
          .from('products')
          .select('*, category:product_categories(name), supplier:suppliers(name)')
          .eq('business_id', ctx.business.id)
          .eq('is_active', true)
          .order('created_at', { ascending: false }),
        supabase
          .from('product_categories')
          .select('*')
          .eq('business_id', ctx.business.id)
          .order('name'),
        supabase
          .from('suppliers')
          .select('id, name')
          .eq('business_id', ctx.business.id)
          .order('name'),
        supabase
          .from('inventory_movements')
          .select('*, product:products(name, sku)')
          .eq('business_id', ctx.business.id)
          .order('created_at', { ascending: false })
          .limit(40),
      ]);

    if (prodErr) return jsonError(prodErr.message, 400);

    return jsonOk({
      products: products ?? [],
      categories: categories ?? [],
      suppliers: suppliers ?? [],
      movements: movements ?? [],
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const ctx = await requireProtectedApi(req, { rateLimitKey: 'products-write' });
    const supabase = await createSupabaseServerClient();
    if (!supabase) return jsonError('Supabase unavailable', 503);

    const body = await req.json();
    const parsed = productInputSchema.parse(body);

    let categoryId = parsed.categoryId ?? null;
    if (!categoryId && parsed.categoryName && parsed.categoryName.trim().length > 0) {
      const catName = parsed.categoryName.trim();
      const { data: existing } = await supabase
        .from('product_categories')
        .select('id')
        .eq('business_id', ctx.business.id)
        .eq('name', catName)
        .maybeSingle();

      if (existing) {
        categoryId = existing.id;
      } else {
        const { data: createdCat } = await supabase
          .from('product_categories')
          .insert({ business_id: ctx.business.id, name: catName })
          .select('id')
          .single();
        categoryId = createdCat?.id ?? null;
      }
    }

    const { data: product, error } = await supabase
      .from('products')
      .insert({
        business_id: ctx.business.id,
        category_id: categoryId,
        supplier_id: parsed.supplierId ?? null,
        name: parsed.name,
        sku: parsed.sku,
        unit: parsed.unit,
        cost_price_paise: parsed.costPricePaise,
        selling_price_paise: parsed.sellingPricePaise,
        gst_rate_bps: parsed.gstRateBps,
        stock_quantity: parsed.isService ? 0 : parsed.stockQuantity,
        min_stock: parsed.isService ? 0 : parsed.minStock,
        image_url: parsed.imageUrl,
        is_service: parsed.isService,
      })
      .select('*, category:product_categories(name), supplier:suppliers(name)')
      .single();

    if (error) return jsonError(error.message, 400);

    if (!parsed.isService && parsed.stockQuantity > 0 && product) {
      await supabase.from('inventory_movements').insert({
        business_id: ctx.business.id,
        product_id: product.id,
        movement_type: 'initial',
        quantity_delta: parsed.stockQuantity,
        balance_after: parsed.stockQuantity,
        reference_type: 'product',
        reference_id: product.id,
        reason: 'Opening stock',
        created_by: ctx.user.id,
      });
    }

    return jsonOk({ product }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}

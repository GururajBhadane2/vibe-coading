import { NextRequest } from 'next/server';
import { z } from 'zod';
import { requireProtectedApi } from '@/lib/auth/request-guard';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { handleApiError, jsonError, jsonOk } from '@/lib/api-response';

const cafeActionSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('create_table'),
    tableNumber: z.string().trim().min(1).max(20),
    capacity: z.number().int().min(1).max(30),
    area: z.string().trim().max(40).default('Main Floor'),
  }),
  z.object({
    action: z.literal('create_order'),
    tableId: z.string().uuid().nullable().optional(),
    customerId: z.string().uuid().nullable().optional(),
    orderType: z.enum(['dine_in', 'takeaway', 'delivery']).default('dine_in'),
    notes: z.string().trim().max(300).default(''),
    items: z
      .array(
        z.object({
          productId: z.string().uuid(),
          itemName: z.string().min(1),
          quantity: z.number().int().positive(),
          unitPricePaise: z.number().int().min(0),
        })
      )
      .min(1),
  }),
  z.object({
    action: z.literal('update_order_status'),
    orderId: z.string().uuid(),
    status: z.enum(['pending', 'preparing', 'ready', 'served', 'cancelled']),
  }),
  z.object({
    action: z.literal('bill_order'),
    orderId: z.string().uuid(),
    paidPaise: z.number().int().min(0).default(0),
    paymentMethod: z.enum(['cash', 'upi', 'card', 'bank_transfer', 'other']).default('upi'),
  }),
  z.object({
    action: z.literal('upsert_recipe'),
    productId: z.string().uuid(),
    yieldServings: z.number().positive().default(1),
    prepNotes: z.string().trim().max(400).default(''),
    ingredients: z
      .array(
        z.object({
          ingredientProductId: z.string().uuid(),
          quantityPerServing: z.number().positive(),
          unit: z.string().trim().min(1).max(20),
        })
      )
      .min(1),
  }),
]);

export async function GET(req: NextRequest) {
  try {
    const ctx = await requireProtectedApi(req, { rateLimitKey: 'cafe-read' });
    const supabase = await createSupabaseServerClient();
    if (!supabase) return jsonError('Supabase unavailable', 503);

    const [{ data: tables }, { data: orders }, { data: products }, { data: recipes }, { data: customers }] =
      await Promise.all([
        supabase
          .from('restaurant_tables')
          .select('*')
          .eq('business_id', ctx.business.id)
          .order('table_number'),
        supabase
          .from('restaurant_orders')
          .select('*, table:restaurant_tables(table_number), items:restaurant_order_items(*)')
          .eq('business_id', ctx.business.id)
          .order('created_at', { ascending: false })
          .limit(60),
        supabase
          .from('products')
          .select('*')
          .eq('business_id', ctx.business.id)
          .eq('is_active', true)
          .order('name'),
        supabase
          .from('recipes')
          .select('*, product:products(name, selling_price_paise), ingredients:recipe_ingredients(*, ingredient:products(name, cost_price_paise, unit))')
          .eq('business_id', ctx.business.id),
        supabase
          .from('customers')
          .select('id, name, phone')
          .eq('business_id', ctx.business.id)
          .order('name'),
      ]);

    return jsonOk({
      tables: tables ?? [],
      orders: orders ?? [],
      products: products ?? [],
      recipes: recipes ?? [],
      customers: customers ?? [],
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const ctx = await requireProtectedApi(req, { rateLimitKey: 'cafe-write' });
    const supabase = await createSupabaseServerClient();
    if (!supabase) return jsonError('Supabase unavailable', 503);

    const body = await req.json();
    const parsed = cafeActionSchema.parse(body);

    if (parsed.action === 'create_table') {
      const { data, error } = await supabase
        .from('restaurant_tables')
        .insert({
          business_id: ctx.business.id,
          table_number: parsed.tableNumber,
          capacity: parsed.capacity,
          area: parsed.area,
        })
        .select()
        .single();
      if (error) return jsonError(error.message, 400);
      return jsonOk({ table: data }, 201);
    }

    if (parsed.action === 'create_order') {
      const totalPaise = parsed.items.reduce(
        (s, it) => s + it.quantity * it.unitPricePaise,
        0
      );
      const orderNumber = `KOT-${Date.now().toString().slice(-5)}`;

      const { data: order, error: ordErr } = await supabase
        .from('restaurant_orders')
        .insert({
          business_id: ctx.business.id,
          table_id: parsed.tableId ?? null,
          customer_id: parsed.customerId ?? null,
          order_number: orderNumber,
          order_type: parsed.orderType,
          status: 'pending',
          total_paise: totalPaise,
          notes: parsed.notes,
          created_by: ctx.user.id,
        })
        .select()
        .single();

      if (ordErr || !order) return jsonError(ordErr?.message ?? 'Order error', 400);

      await supabase.from('restaurant_order_items').insert(
        parsed.items.map((it) => ({
          business_id: ctx.business.id,
          order_id: order.id,
          product_id: it.productId,
          item_name: it.itemName,
          quantity: it.quantity,
          unit_price_paise: it.unitPricePaise,
          kitchen_status: 'queued',
        }))
      );

      if (parsed.tableId) {
        await supabase
          .from('restaurant_tables')
          .update({ status: 'occupied' })
          .eq('id', parsed.tableId)
          .eq('business_id', ctx.business.id);
      }

      return jsonOk({ order }, 201);
    }

    if (parsed.action === 'update_order_status') {
      const { data: ord, error } = await supabase
        .from('restaurant_orders')
        .update({ status: parsed.status, updated_at: new Date().toISOString() })
        .eq('id', parsed.orderId)
        .eq('business_id', ctx.business.id)
        .select('table_id')
        .single();

      if (error) return jsonError(error.message, 400);

      const itemStatus =
        parsed.status === 'preparing'
          ? 'cooking'
          : parsed.status === 'ready'
          ? 'ready'
          : parsed.status === 'served'
          ? 'served'
          : 'queued';

      await supabase
        .from('restaurant_order_items')
        .update({ kitchen_status: itemStatus })
        .eq('order_id', parsed.orderId)
        .eq('business_id', ctx.business.id);

      if (parsed.status === 'cancelled' && ord?.table_id) {
        await supabase
          .from('restaurant_tables')
          .update({ status: 'available' })
          .eq('id', ord.table_id);
      }

      return jsonOk({ updated: true });
    }

    if (parsed.action === 'bill_order') {
      const { data: order } = await supabase
        .from('restaurant_orders')
        .select('*, items:restaurant_order_items(*)')
        .eq('id', parsed.orderId)
        .eq('business_id', ctx.business.id)
        .single();

      if (!order) return jsonError('Order not found', 404);
      if (order.status === 'billed') return jsonError('Order is already billed', 400);

      const items = (order.items ?? []) as Array<{
        product_id: string | null;
        item_name: string;
        quantity: number;
        unit_price_paise: number;
      }>;

      const { data: invRes, error: invErr } = await supabase.rpc('create_invoice_atomic', {
        p_business_id: ctx.business.id,
        p_customer_id: order.customer_id ?? null,
        p_source_module: 'cafe',
        p_discount_paise: 0,
        p_paid_paise: parsed.paidPaise,
        p_payment_method: parsed.paymentMethod,
        p_due_date: null,
        p_notes: `Café Order ${order.order_number}`,
        p_items: items.map((it) => ({
          product_id: it.product_id,
          description: it.item_name,
          quantity: it.quantity,
          unit_price_paise: it.unit_price_paise,
          gst_rate_bps: 500,
          discount_paise: 0,
        })),
      });

      if (invErr) return jsonError(invErr.message, 400);

      await supabase
        .from('restaurant_orders')
        .update({
          status: 'billed',
          invoice_id: invRes?.invoice_id ?? null,
          updated_at: new Date().toISOString(),
        })
        .eq('id', order.id);

      if (order.table_id) {
        await supabase
          .from('restaurant_tables')
          .update({ status: 'available' })
          .eq('id', order.table_id);
      }

      return jsonOk({ billed: true, invoice: invRes });
    }

    if (parsed.action === 'upsert_recipe') {
      const { data: existing } = await supabase
        .from('recipes')
        .select('id')
        .eq('business_id', ctx.business.id)
        .eq('product_id', parsed.productId)
        .maybeSingle();

      let recipeId = existing?.id;
      if (!recipeId) {
        const { data: created, error } = await supabase
          .from('recipes')
          .insert({
            business_id: ctx.business.id,
            product_id: parsed.productId,
            yield_servings: parsed.yieldServings,
            prep_notes: parsed.prepNotes,
          })
          .select('id')
          .single();
        if (error || !created) return jsonError(error?.message ?? 'Recipe error', 400);
        recipeId = created.id;
      } else {
        await supabase
          .from('recipes')
          .update({
            yield_servings: parsed.yieldServings,
            prep_notes: parsed.prepNotes,
            updated_at: new Date().toISOString(),
          })
          .eq('id', recipeId);
        await supabase.from('recipe_ingredients').delete().eq('recipe_id', recipeId);
      }

      await supabase.from('recipe_ingredients').insert(
        parsed.ingredients.map((ing) => ({
          business_id: ctx.business.id,
          recipe_id: recipeId,
          ingredient_product_id: ing.ingredientProductId,
          quantity_per_serving: ing.quantityPerServing,
          unit: ing.unit,
        }))
      );

      return jsonOk({ recipeId }, 201);
    }

    return jsonError('Unsupported action', 400);
  } catch (err) {
    return handleApiError(err);
  }
}

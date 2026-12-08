import { NextRequest } from 'next/server';
import { z } from 'zod';
import { requireProtectedApi } from '@/lib/auth/request-guard';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { handleApiError, jsonError, jsonOk } from '@/lib/api-response';

const demoActionSchema = z.object({
  action: z.enum(['seed', 'reset']),
  confirm: z.literal(true),
});

export async function POST(req: NextRequest) {
  try {
    const ctx = await requireProtectedApi(req, { rateLimitKey: 'demo-data' });
    const supabase = await createSupabaseServerClient();
    if (!supabase) return jsonError('Supabase unavailable', 503);

    const body = await req.json();
    const parsed = demoActionSchema.parse(body);

    const businessId = ctx.business.id;

    if (parsed.action === 'reset') {
      // Clear operational records inside this business only (never crosses tenants)
      await Promise.all([
        supabase.from('restaurant_orders').delete().eq('business_id', businessId),
        supabase.from('restaurant_tables').delete().eq('business_id', businessId),
        supabase.from('housekeeping').delete().eq('business_id', businessId),
        supabase.from('bookings').delete().eq('business_id', businessId),
        supabase.from('rooms').delete().eq('business_id', businessId),
        supabase.from('supplier_payments').delete().eq('business_id', businessId),
        supabase.from('supplier_invoices').delete().eq('business_id', businessId),
        supabase.from('payments').delete().eq('business_id', businessId),
        supabase.from('invoice_items').delete().eq('business_id', businessId),
        supabase.from('invoices').delete().eq('business_id', businessId),
        supabase.from('inventory_movements').delete().eq('business_id', businessId),
        supabase.from('expenses').delete().eq('business_id', businessId),
        supabase.from('products').delete().eq('business_id', businessId),
        supabase.from('customers').delete().eq('business_id', businessId),
        supabase.from('suppliers').delete().eq('business_id', businessId),
        supabase.from('product_categories').delete().eq('business_id', businessId),
        supabase.from('ai_recommendations').delete().eq('business_id', businessId),
      ]);

      await supabase
        .from('businesses')
        .update({ is_demo: false })
        .eq('id', businessId);

      return jsonOk({ reset: true });
    }

    // Seed realistic Indian small business sample dataset clearly marked as demo
    await supabase
      .from('businesses')
      .update({ is_demo: true })
      .eq('id', businessId);

    const { data: sup } = await supabase
      .from('suppliers')
      .insert({
        business_id: businessId,
        name: 'Metro Wholesale Distributors',
        contact_name: 'Vikram Joshi',
        phone: '+91 98200 11223',
        lead_time_days: 3,
      })
      .select()
      .single();

    const { data: cat } = await supabase
      .from('product_categories')
      .upsert(
        { business_id: businessId, name: 'Daily Essentials' },
        { onConflict: 'business_id,name' }
      )
      .select()
      .single();

    const { data: products } = await supabase
      .from('products')
      .insert([
        {
          business_id: businessId,
          category_id: cat?.id ?? null,
          supplier_id: sup?.id ?? null,
          name: 'Maggi Noodles 70g',
          sku: 'DEMO-MAG-70',
          unit: 'pcs',
          cost_price_paise: 1100,
          selling_price_paise: 1400,
          gst_rate_bps: 1200,
          stock_quantity: 5,
          min_stock: 10,
        },
        {
          business_id: businessId,
          category_id: cat?.id ?? null,
          supplier_id: sup?.id ?? null,
          name: 'Coca Cola 500ml',
          sku: 'DEMO-COKE-500',
          unit: 'btl',
          cost_price_paise: 3000,
          selling_price_paise: 4000,
          gst_rate_bps: 2800,
          stock_quantity: 8,
          min_stock: 12,
        },
        {
          business_id: businessId,
          category_id: cat?.id ?? null,
          supplier_id: sup?.id ?? null,
          name: 'Aashirvaad Atta 5kg',
          sku: 'DEMO-ATTA-5K',
          unit: 'bag',
          cost_price_paise: 21000,
          selling_price_paise: 26500,
          gst_rate_bps: 500,
          stock_quantity: 32,
          min_stock: 8,
        },
        {
          business_id: businessId,
          category_id: cat?.id ?? null,
          supplier_id: sup?.id ?? null,
          name: 'Artisan Filter Coffee Pack',
          sku: 'DEMO-COF-250',
          unit: 'pack',
          cost_price_paise: 15000,
          selling_price_paise: 24000,
          gst_rate_bps: 500,
          stock_quantity: 18,
          min_stock: 5,
        },
      ])
      .select();

    const { data: customers } = await supabase
      .from('customers')
      .insert([
        { business_id: businessId, name: 'Rohit Sharma', phone: '+91 98111 22334' },
        { business_id: businessId, name: 'Sneha Patil', phone: '+91 98222 33445' },
        { business_id: businessId, name: 'Aman Patel', phone: '+91 98333 44556' },
      ])
      .select();

    if (products && products.length > 0 && customers && customers.length > 0) {
      // Create 2 sample invoices via atomic RPC
      await supabase.rpc('create_invoice_atomic', {
        p_business_id: businessId,
        p_customer_id: customers[0].id,
        p_source_module: 'core',
        p_discount_paise: 0,
        p_paid_paise: 100000,
        p_payment_method: 'upi',
        p_due_date: null,
        p_notes: 'Sample Demo Invoice',
        p_items: [
          {
            product_id: products[2].id,
            description: products[2].name,
            quantity: 3,
            unit_price_paise: products[2].selling_price_paise,
            gst_rate_bps: products[2].gst_rate_bps,
            discount_paise: 0,
          },
        ],
      });

      await supabase.rpc('create_invoice_atomic', {
        p_business_id: businessId,
        p_customer_id: customers[1].id,
        p_source_module: 'core',
        p_discount_paise: 0,
        p_paid_paise: 0,
        p_payment_method: 'cash',
        p_due_date: new Date(Date.now() + 7 * 86400_000).toISOString().slice(0, 10),
        p_notes: 'Sample Credit Demo Invoice',
        p_items: [
          {
            product_id: products[3].id,
            description: products[3].name,
            quantity: 2,
            unit_price_paise: products[3].selling_price_paise,
            gst_rate_bps: products[3].gst_rate_bps,
            discount_paise: 0,
          },
        ],
      });
    }

    const today = new Date().toISOString().slice(0, 10);
    await supabase.from('expenses').insert([
      {
        business_id: businessId,
        category: 'Electricity & Utilities',
        amount_paise: 124000,
        expense_date: today,
        payment_method: 'upi',
        description: 'Sample Shop Electricity Bill',
        created_by: ctx.user.id,
      },
      {
        business_id: businessId,
        category: 'Rent',
        amount_paise: 1500000,
        expense_date: today,
        payment_method: 'bank_transfer',
        description: 'Sample Monthly Store Rent',
        created_by: ctx.user.id,
      },
    ]);

    if (sup) {
      await supabase.from('supplier_invoices').insert({
        business_id: businessId,
        supplier_id: sup.id,
        invoice_number: 'DEMO-SUP-101',
        invoice_date: today,
        due_date: new Date(Date.now() - 2 * 86400_000).toISOString().slice(0, 10),
        subtotal_paise: 420000,
        tax_paise: 50400,
        total_paise: 470400,
        paid_paise: 100000,
        balance_paise: 370400,
        status: 'partial',
        notes: 'Sample Overdue Supplier Bill',
        created_by: ctx.user.id,
      });
    }

    return jsonOk({ seeded: true, isDemo: true });
  } catch (err) {
    return handleApiError(err);
  }
}

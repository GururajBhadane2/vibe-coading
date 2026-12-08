import { NextRequest } from 'next/server';
import { z } from 'zod';
import { requireProtectedApi } from '@/lib/auth/request-guard';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { handleApiError, jsonError, jsonOk } from '@/lib/api-response';

const confirmScannedInvoiceSchema = z.object({
  supplierName: z.string().trim().min(1),
  invoiceNumber: z.string().trim().min(1),
  invoiceDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  gstPaise: z.number().int().min(0),
  totalPaise: z.number().int().min(0),
  addStock: z.boolean().default(true),
  items: z
    .array(
      z.object({
        productName: z.string().trim().min(1),
        quantity: z.number().positive(),
        unitPricePaise: z.number().int().min(0),
        gstRateBps: z.number().int().min(0).max(5000).default(0),
      })
    )
    .min(1),
});

export async function POST(req: NextRequest) {
  try {
    const ctx = await requireProtectedApi(req, { rateLimitKey: 'ai-scan-confirm' });
    const supabase = await createSupabaseServerClient();
    if (!supabase) return jsonError('Supabase unavailable', 503);

    const body = await req.json();
    const parsed = confirmScannedInvoiceSchema.parse(body);

    // Find or create supplier
    let { data: supplier } = await supabase
      .from('suppliers')
      .select('id')
      .eq('business_id', ctx.business.id)
      .ilike('name', parsed.supplierName)
      .maybeSingle();

    if (!supplier) {
      const { data: createdSup, error: supErr } = await supabase
        .from('suppliers')
        .insert({ business_id: ctx.business.id, name: parsed.supplierName })
        .select('id')
        .single();
      if (supErr) return jsonError(supErr.message, 400);
      supplier = createdSup;
    }

    const subtotalPaise = Math.max(0, parsed.totalPaise - parsed.gstPaise);
    const { data: supplierInvoice, error: siErr } = await supabase
      .from('supplier_invoices')
      .insert({
        business_id: ctx.business.id,
        supplier_id: supplier.id,
        invoice_number: parsed.invoiceNumber,
        invoice_date: parsed.invoiceDate,
        due_date: parsed.dueDate,
        subtotal_paise: subtotalPaise,
        tax_paise: parsed.gstPaise,
        total_paise: parsed.totalPaise,
        paid_paise: 0,
        balance_paise: parsed.totalPaise,
        status: 'unpaid',
        raw_extracted_json: parsed,
        verified_at: new Date().toISOString(),
        created_by: ctx.user.id,
      })
      .select()
      .single();

    if (siErr) return jsonError(siErr.message, 400);

    if (parsed.addStock) {
      for (const item of parsed.items) {
        const { data: existingProd } = await supabase
          .from('products')
          .select('id, stock_quantity')
          .eq('business_id', ctx.business.id)
          .ilike('name', item.productName)
          .maybeSingle();

        if (existingProd) {
          const nextStock = Number(existingProd.stock_quantity) + item.quantity;
          await supabase
            .from('products')
            .update({
              stock_quantity: nextStock,
              cost_price_paise: item.unitPricePaise,
              updated_at: new Date().toISOString(),
            })
            .eq('id', existingProd.id);

          await supabase.from('inventory_movements').insert({
            business_id: ctx.business.id,
            product_id: existingProd.id,
            movement_type: 'purchase',
            quantity_delta: item.quantity,
            balance_after: nextStock,
            reference_type: 'supplier_invoice',
            reference_id: supplierInvoice.id,
            reason: `Verified Bill ${parsed.invoiceNumber}`,
            created_by: ctx.user.id,
          });
        } else {
          const { data: createdProd } = await supabase
            .from('products')
            .insert({
              business_id: ctx.business.id,
              supplier_id: supplier.id,
              name: item.productName,
              cost_price_paise: item.unitPricePaise,
              selling_price_paise: Math.round(item.unitPricePaise * 1.2),
              gst_rate_bps: item.gstRateBps,
              stock_quantity: item.quantity,
              min_stock: 5,
            })
            .select('id')
            .single();

          if (createdProd) {
            await supabase.from('inventory_movements').insert({
              business_id: ctx.business.id,
              product_id: createdProd.id,
              movement_type: 'purchase',
              quantity_delta: item.quantity,
              balance_after: item.quantity,
              reference_type: 'supplier_invoice',
              reference_id: supplierInvoice.id,
              reason: `Verified Bill ${parsed.invoiceNumber}`,
              created_by: ctx.user.id,
            });
          }
        }
      }
    }

    return jsonOk({ supplierInvoice }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}

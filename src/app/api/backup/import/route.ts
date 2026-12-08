import { NextRequest } from 'next/server';
import { z } from 'zod';
import { requireProtectedApi } from '@/lib/auth/request-guard';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { backupImportSchema } from '@/lib/validation/schemas';
import { handleApiError, jsonError, jsonOk } from '@/lib/api-response';

const productBackupItem = z.object({
  name: z.string().min(1),
  sku: z.string().optional().default(''),
  unit: z.string().optional().default('pcs'),
  cost_price_paise: z.number().int().min(0).default(0),
  selling_price_paise: z.number().int().min(0).default(0),
  gst_rate_bps: z.number().int().min(0).max(5000).default(0),
  stock_quantity: z.number().min(0).default(0),
  min_stock: z.number().min(0).default(5),
  is_service: z.boolean().optional().default(false),
});

const customerBackupItem = z.object({
  name: z.string().min(1),
  phone: z.string().optional().default(''),
  email: z.string().optional().default(''),
  address: z.string().optional().default(''),
  gstin: z.string().optional().default(''),
});

const expenseBackupItem = z.object({
  category: z.string().min(1),
  amount_paise: z.number().int().positive(),
  expense_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  payment_method: z.enum(['cash', 'upi', 'card', 'bank_transfer', 'other']).optional().default('cash'),
  description: z.string().optional().default(''),
  vendor_name: z.string().optional().default(''),
});

export async function POST(req: NextRequest) {
  try {
    const ctx = await requireProtectedApi(req, { rateLimitKey: 'backup-import' });
    const supabase = await createSupabaseServerClient();
    if (!supabase) return jsonError('Supabase unavailable', 503);

    const body = await req.json();
    const parsed = backupImportSchema.parse(body);

    const validProducts = z.array(productBackupItem).parse(parsed.products);
    const validCustomers = z.array(customerBackupItem).parse(parsed.customers);
    const validExpenses = z.array(expenseBackupItem).parse(parsed.expenses);

    let importedCount = 0;

    if (parsed.categories.length > 0) {
      await supabase.from('product_categories').upsert(
        parsed.categories.map((c) => ({
          business_id: ctx.business.id,
          name: c.name,
          description: c.description ?? '',
        })),
        { onConflict: 'business_id,name' }
      );
      importedCount += parsed.categories.length;
    }

    if (validProducts.length > 0) {
      const { error } = await supabase.from('products').insert(
        validProducts.map((p) => ({
          business_id: ctx.business.id,
          name: p.name,
          sku: p.sku,
          unit: p.unit,
          cost_price_paise: p.cost_price_paise,
          selling_price_paise: p.selling_price_paise,
          gst_rate_bps: p.gst_rate_bps,
          stock_quantity: p.stock_quantity,
          min_stock: p.min_stock,
          is_service: p.is_service,
        }))
      );
      if (error) return jsonError(`Products import failed: ${error.message}`, 400);
      importedCount += validProducts.length;
    }

    if (validCustomers.length > 0) {
      const { error } = await supabase.from('customers').insert(
        validCustomers.map((c) => ({
          business_id: ctx.business.id,
          name: c.name,
          phone: c.phone,
          email: c.email,
          address: c.address,
          gstin: c.gstin,
        }))
      );
      if (error) return jsonError(`Customers import failed: ${error.message}`, 400);
      importedCount += validCustomers.length;
    }

    if (validExpenses.length > 0) {
      const { error } = await supabase.from('expenses').insert(
        validExpenses.map((e) => ({
          business_id: ctx.business.id,
          category: e.category,
          amount_paise: e.amount_paise,
          expense_date: e.expense_date,
          payment_method: e.payment_method,
          description: e.description,
          vendor_name: e.vendor_name,
          created_by: ctx.user.id,
        }))
      );
      if (error) return jsonError(`Expenses import failed: ${error.message}`, 400);
      importedCount += validExpenses.length;
    }

    return jsonOk({ importedRecords: importedCount });
  } catch (err) {
    return handleApiError(err);
  }
}

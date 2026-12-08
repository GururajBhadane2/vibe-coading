import { AuthenticatedShell } from '@/components/layout/authenticated-shell';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { ProductsClient } from '@/components/products/products-client';
import type { Product, ProductCategory } from '@/types/database';

export default async function ProductsPage() {
  return (
    <AuthenticatedShell>
      {async (ctx) => {
        const supabase = await createSupabaseServerClient();
        const [{ data: products }, { data: categories }, { data: suppliers }, { data: movements }] =
          supabase
            ? await Promise.all([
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
              ])
            : [{ data: [] }, { data: [] }, { data: [] }, { data: [] }];

        return (
          <ProductsClient
            initialProducts={(products ?? []) as Product[]}
            initialCategories={(categories ?? []) as ProductCategory[]}
            suppliers={(suppliers ?? []) as Array<{ id: string; name: string }>}
            initialMovements={movements ?? []}
          />
        );
      }}
    </AuthenticatedShell>
  );
}

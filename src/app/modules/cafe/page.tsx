import { AuthenticatedShell } from '@/components/layout/authenticated-shell';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { CafeClient } from '@/components/modules/cafe-client';
import type {
  Product,
  RecipeWithIngredients,
  RestaurantOrder,
  RestaurantTable,
} from '@/types/database';

export default async function CafeModulePage() {
  return (
    <AuthenticatedShell>
      {async (ctx) => {
        const supabase = await createSupabaseServerClient();
        const [{ data: tables }, { data: orders }, { data: products }, { data: recipes }] =
          supabase
            ? await Promise.all([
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
              ])
            : [{ data: [] }, { data: [] }, { data: [] }, { data: [] }];

        return (
          <CafeClient
            initialTables={(tables ?? []) as RestaurantTable[]}
            initialOrders={(orders ?? []) as RestaurantOrder[]}
            products={(products ?? []) as Product[]}
            initialRecipes={(recipes ?? []) as RecipeWithIngredients[]}
          />
        );
      }}
    </AuthenticatedShell>
  );
}

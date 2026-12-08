import { AuthenticatedShell } from '@/components/layout/authenticated-shell';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { ExpensesClient } from '@/components/expenses/expenses-client';
import type { Expense } from '@/types/database';

export default async function ExpensesPage() {
  return (
    <AuthenticatedShell>
      {async (ctx) => {
        const supabase = await createSupabaseServerClient();
        const { data: expenses } = supabase
          ? await supabase
              .from('expenses')
              .select('*')
              .eq('business_id', ctx.business.id)
              .order('expense_date', { ascending: false })
              .limit(200)
          : { data: [] };

        return <ExpensesClient initialExpenses={(expenses ?? []) as Expense[]} />;
      }}
    </AuthenticatedShell>
  );
}

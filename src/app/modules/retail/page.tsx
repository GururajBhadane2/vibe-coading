import { AuthenticatedShell } from '@/components/layout/authenticated-shell';
import { getAuthorizedBusinessSnapshot } from '@/lib/ai/business-context';
import { RetailClient } from '@/components/modules/retail-client';

export default async function RetailModulePage() {
  return (
    <AuthenticatedShell>
      {async (ctx) => {
        const snapshot = await getAuthorizedBusinessSnapshot(ctx.business.id);
        return (
          <RetailClient
            products={snapshot.products}
            invoices={snapshot.invoices}
            invoiceItems={snapshot.invoiceItems}
            reorderRecommendations={snapshot.inventoryIntel.reorderRecommendations}
            deadStock={snapshot.inventoryIntel.deadStock}
          />
        );
      }}
    </AuthenticatedShell>
  );
}

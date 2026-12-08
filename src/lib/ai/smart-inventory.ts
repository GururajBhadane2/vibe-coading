import type { InvoiceItemMetricInput, InvoiceMetricInput } from '@/lib/analytics/business-metrics';

export interface SmartInventoryItem {
  productId: string;
  name: string;
  sku: string;
  currentStock: number;
  minStock: number;
  dailyVelocity: number;
  daysUntilStockout: number | null;
  predictedStockoutDate: string | null;
  recommendedOrderQty: number;
  estimatedOrderCostPaise: number;
  leadTimeDays: number;
  classification: 'reorder_urgent' | 'fast_moving' | 'dead_stock' | 'healthy';
}

export function analyzeSmartInventory(
  products: Array<{
    id: string;
    name: string;
    sku: string;
    cost_price_paise: number;
    selling_price_paise: number;
    stock_quantity: number;
    min_stock: number;
    is_service: boolean;
    supplier_id: string | null;
  }>,
  invoices: InvoiceMetricInput[],
  invoiceItems: InvoiceItemMetricInput[],
  suppliers: Array<{ id: string; lead_time_days: number }>,
  now = new Date()
) {
  const cutoff30 = new Date(now);
  cutoff30.setDate(cutoff30.getDate() - 30);
  const cutoffIso = cutoff30.toISOString().slice(0, 10);

  const recentInvoiceIds = new Set(
    invoices
      .filter((i) => i.status !== 'cancelled' && i.issued_at.slice(0, 10) >= cutoffIso)
      .map((i) => i.id)
  );

  const soldQtyByProduct = new Map<string, number>();
  for (const item of invoiceItems) {
    if (!item.product_id || !recentInvoiceIds.has(item.invoice_id)) continue;
    soldQtyByProduct.set(
      item.product_id,
      (soldQtyByProduct.get(item.product_id) ?? 0) + Number(item.quantity)
    );
  }

  const supplierLeadMap = new Map(suppliers.map((s) => [s.id, s.lead_time_days]));

  const analyzed: SmartInventoryItem[] = products
    .filter((p) => !p.is_service)
    .map((p) => {
      const sold30d = soldQtyByProduct.get(p.id) ?? 0;
      const dailyVelocity = Number((sold30d / 30).toFixed(2));
      const stock = Number(p.stock_quantity);
      const minStock = Number(p.min_stock);
      const leadTimeDays = p.supplier_id ? supplierLeadMap.get(p.supplier_id) ?? 3 : 3;

      const daysUntilStockout =
        dailyVelocity > 0 ? Math.floor(stock / dailyVelocity) : null;

      let predictedStockoutDate: string | null = null;
      if (daysUntilStockout !== null) {
        const d = new Date(now);
        d.setDate(d.getDate() + daysUntilStockout);
        predictedStockoutDate = d.toISOString().slice(0, 10);
      }

      const targetDaysCover = Math.max(14, leadTimeDays + 10);
      const targetUnits = Math.ceil(dailyVelocity * targetDaysCover + minStock);
      const recommendedOrderQty = Math.max(0, targetUnits - Math.floor(stock));

      let classification: SmartInventoryItem['classification'] = 'healthy';
      if (
        stock <= minStock ||
        (daysUntilStockout !== null && daysUntilStockout <= leadTimeDays + 5)
      ) {
        classification = 'reorder_urgent';
      } else if (sold30d === 0 && stock > 0) {
        classification = 'dead_stock';
      } else if (dailyVelocity >= 0.5) {
        classification = 'fast_moving';
      }

      return {
        productId: p.id,
        name: p.name,
        sku: p.sku,
        currentStock: stock,
        minStock,
        dailyVelocity,
        daysUntilStockout,
        predictedStockoutDate,
        recommendedOrderQty,
        estimatedOrderCostPaise: recommendedOrderQty * Number(p.cost_price_paise),
        leadTimeDays,
        classification,
      };
    });

  return {
    reorderRecommendations: analyzed
      .filter((a) => a.classification === 'reorder_urgent' && a.recommendedOrderQty > 0)
      .sort((a, b) => (a.daysUntilStockout ?? 999) - (b.daysUntilStockout ?? 999)),
    fastMoving: analyzed
      .filter((a) => a.dailyVelocity > 0)
      .sort((a, b) => b.dailyVelocity - a.dailyVelocity)
      .slice(0, 8),
    deadStock: analyzed.filter((a) => a.classification === 'dead_stock'),
    allItems: analyzed,
  };
}

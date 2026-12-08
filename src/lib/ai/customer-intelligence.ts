import type { InvoiceMetricInput } from '@/lib/analytics/business-metrics';
import { daysSince } from '@/lib/utils';

export interface CustomerIntelRow {
  id: string;
  name: string;
  phone: string;
  invoiceCount: number;
  totalSpentPaise: number;
  pendingPaise: number;
  daysSinceLastPurchase: number | null;
  segment: 'vip' | 'repeat' | 'inactive' | 'credit_risk' | 'new';
}

export function analyzeCustomers(
  customers: Array<{ id: string; name: string; phone: string }>,
  invoices: InvoiceMetricInput[],
  now = new Date()
) {
  const activeInvoices = invoices.filter((i) => i.status !== 'cancelled');

  const rows: CustomerIntelRow[] = customers.map((c) => {
    const custInvs = activeInvoices
      .filter((i) => i.customer_id === c.id)
      .sort((a, b) => b.issued_at.localeCompare(a.issued_at));

    const totalSpentPaise = custInvs.reduce((s, i) => s + Number(i.total_paise), 0);
    const pendingPaise = custInvs.reduce((s, i) => s + Number(i.balance_paise), 0);
    const lastDate = custInvs[0]?.issued_at ?? null;
    const daysSinceLastPurchase = lastDate ? daysSince(lastDate, now) : null;

    let segment: CustomerIntelRow['segment'] = 'new';
    if (pendingPaise > 0 && (daysSinceLastPurchase ?? 0) >= 7) {
      segment = 'credit_risk';
    } else if (daysSinceLastPurchase !== null && daysSinceLastPurchase >= 30) {
      segment = 'inactive';
    } else if (custInvs.length >= 3 || totalSpentPaise >= 500000) {
      segment = 'vip';
    } else if (custInvs.length >= 2) {
      segment = 'repeat';
    }

    return {
      id: c.id,
      name: c.name,
      phone: c.phone,
      invoiceCount: custInvs.length,
      totalSpentPaise,
      pendingPaise,
      daysSinceLastPurchase,
      segment,
    };
  });

  return {
    mostValuable: [...rows]
      .sort((a, b) => b.totalSpentPaise - a.totalSpentPaise)
      .slice(0, 6),
    inactive: rows.filter(
      (r) => r.daysSinceLastPurchase !== null && r.daysSinceLastPurchase >= 30
    ),
    repeatCustomers: rows.filter((r) => r.invoiceCount >= 2),
    pendingPayments: rows
      .filter((r) => r.pendingPaise > 0)
      .sort((a, b) => b.pendingPaise - a.pendingPaise),
  };
}

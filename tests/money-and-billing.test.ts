import { describe, expect, it } from 'vitest';
import {
  calculateInvoiceTotals,
  calculateLineItemTotals,
  calculateProfitMetrics,
  formatINR,
  rupeesToPaise,
} from '@/lib/money';

describe('Integer Paise Financial Engine', () => {
  it('converts rupee strings accurately without IEEE-754 drift', () => {
    expect(rupeesToPaise('19.99')).toBe(1999);
    expect(rupeesToPaise('0.1') + rupeesToPaise('0.2')).toBe(30);
    expect(rupeesToPaise('₹18,450.50')).toBe(1845050);
    expect(() => rupeesToPaise('abc')).toThrow();
  });

  it('formats INR with Indian numbering system', () => {
    expect(formatINR(1845000)).toBe('₹18,450');
    expect(formatINR(1845050)).toBe('₹18,450.50');
    expect(formatINR(12500000)).toBe('₹1,25,000');
  });

  it('calculates GST accurately in integer paise using basis points', () => {
    const line18 = calculateLineItemTotals({
      quantity: 2,
      unitPricePaise: 10000, // ₹100.00
      costPricePaise: 7000,
      gstRateBps: 1800, // 18%
    });
    expect(line18.basePaise).toBe(20000);
    expect(line18.taxPaise).toBe(3600);
    expect(line18.lineTotalPaise).toBe(23600);
    expect(line18.cogsPaise).toBe(14000);

    const line5 = calculateLineItemTotals({
      quantity: 1.5,
      unitPricePaise: 20000,
      gstRateBps: 500, // 5%
    });
    expect(line5.basePaise).toBe(30000);
    expect(line5.taxPaise).toBe(1500);
    expect(line5.lineTotalPaise).toBe(31500);
  });

  it('computes invoice totals for paid, partial, and credit payments', () => {
    const items = [
      { quantity: 2, unitPricePaise: 50000, costPricePaise: 30000, gstRateBps: 1200 },
      { quantity: 1, unitPricePaise: 20000, costPricePaise: 12000, gstRateBps: 1800 },
    ];

    const paid = calculateInvoiceTotals(items, 5000, 150000);
    // Subtotal = 100000 + 20000 = 120000; Tax = 12000 + 3600 = 15600; Total = 135600 - 5000 = 130600
    expect(paid.subtotalPaise).toBe(120000);
    expect(paid.taxPaise).toBe(15600);
    expect(paid.totalPaise).toBe(130600);
    expect(paid.paidPaise).toBe(130600); // capped at totalPaise
    expect(paid.balancePaise).toBe(0);
    expect(paid.status).toBe('paid');

    const partial = calculateInvoiceTotals(items, 0, 50000);
    expect(partial.totalPaise).toBe(135600);
    expect(partial.balancePaise).toBe(85600);
    expect(partial.status).toBe('partial');

    const credit = calculateInvoiceTotals(items, 0, 0);
    expect(credit.balancePaise).toBe(135600);
    expect(credit.status).toBe('credit');
  });

  it('computes gross and net profit margins in integer paise', () => {
    const metrics = calculateProfitMetrics(100000, 60000, 15000);
    expect(metrics.grossProfitPaise).toBe(40000);
    expect(metrics.netProfitPaise).toBe(25000);
    expect(metrics.grossMarginBps).toBe(4000);
    expect(metrics.netMarginBps).toBe(2500);
  });
});

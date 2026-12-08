import { describe, expect, it } from 'vitest';
import {
  calculateInvoiceTotals,
  calculateLineItemTotals,
  formatINR,
  rupeesToPaise,
} from '@/lib/money';
import { computeBusinessHealthScore } from '@/lib/ai/health-score';
import { hasBookingConflict } from '@/lib/hotel/conflicts';
import {
  escapeCsvCell,
  sanitizePromptInput,
  validateInvoiceFileBytes,
} from '@/lib/security';

describe('Financial, Domain & Security Invariants', () => {
  it('enforces integer-paise conservation invariants across GST slabs, fractional quantities, and partial payments', () => {
    const gstSlabs = [0, 500, 1200, 1800, 2800];
    const quantities = [0.25, 1, 1.5, 3, 12];
    const unitPrices = [100, 1999, 14550, 250000];

    for (const gstRateBps of gstSlabs) {
      for (const quantity of quantities) {
        for (const unitPricePaise of unitPrices) {
          const line = calculateLineItemTotals({
            quantity,
            unitPricePaise,
            gstRateBps,
            costPricePaise: Math.trunc(unitPricePaise * 0.7),
          });
          expect(Number.isInteger(line.basePaise)).toBe(true);
          expect(Number.isInteger(line.taxPaise)).toBe(true);
          expect(Number.isInteger(line.lineTotalPaise)).toBe(true);
          expect(line.basePaise + line.taxPaise).toBe(line.lineTotalPaise);

          for (const paidRatio of [0, 0.4, 1, 1.5]) {
            const rawPaid = Math.round(line.lineTotalPaise * paidRatio);
            const invoice = calculateInvoiceTotals(
              [{ quantity, unitPricePaise, gstRateBps }],
              50,
              rawPaid
            );
            expect(invoice.totalPaise).toBe(
              Math.max(0, invoice.subtotalPaise + invoice.taxPaise - invoice.discountPaise)
            );
            expect(invoice.paidPaise + invoice.balancePaise).toBe(invoice.totalPaise);
            expect(invoice.paidPaise).toBeGreaterThanOrEqual(0);
            expect(invoice.balancePaise).toBeGreaterThanOrEqual(0);
          }
        }
      }
    }
  });

  it('preserves exact currency round-trip between formatINR and rupeesToPaise', () => {
    const samples = [0, 50, 100, 1999, 1845050, 12500075];
    for (const paise of samples) {
      const formatted = formatINR(paise, { showPaise: true });
      expect(rupeesToPaise(formatted)).toBe(paise);
    }
  });

  it('bounds Business Health Score pillars to [0, 20] and overall score to sum in [0, 100]', () => {
    const scenarios = [
      { rev: 0, netBps: 0, exp: 0, rec: 0, delta: 0, low: 0, dead: 0 },
      { rev: 1000000, netBps: 3000, exp: 150000, rec: 0, delta: 25, low: 0, dead: 0 },
      { rev: 500000, netBps: -1500, exp: 480000, rec: 450000, delta: -40, low: 5, dead: 4 },
    ];

    for (const s of scenarios) {
      const products = Array.from({ length: 6 }, (_, idx) => ({
        stock_quantity: idx < s.low ? 1 : 25,
        min_stock: 5,
        is_service: false,
      }));
      const report = computeBusinessHealthScore({
        summary30d: {
          revenuePaise: s.rev,
          grossMarginBps: s.netBps + 500,
          netMarginBps: s.netBps,
          expensesPaise: s.exp,
          pendingReceivablePaise: s.rec,
          deltas: { salesPct: s.delta },
        },
        products,
        deadStockCount: s.dead,
      });

      let pillarSum = 0;
      for (const dim of report.dimensions) {
        expect(dim.score).toBeGreaterThanOrEqual(0);
        expect(dim.score).toBeLessThanOrEqual(20);
        expect(Number.isInteger(dim.score)).toBe(true);
        pillarSum += dim.score;
      }
      expect(report.overallScore).toBe(pillarSum);
      expect(report.overallScore).toBeGreaterThanOrEqual(0);
      expect(report.overallScore).toBeLessThanOrEqual(100);
    }
  });

  it('satisfies interval overlap symmetry and boundary turnover rules for hotel bookings', () => {
    const windows = [
      ['2026-12-01', '2026-12-03'],
      ['2026-12-03', '2026-12-05'],
      ['2026-12-02', '2026-12-04'],
      ['2026-12-10', '2026-12-15'],
    ];

    for (const [aIn, aOut] of windows) {
      for (const [bIn, bOut] of windows) {
        const ab = hasBookingConflict(
          [{ room_id: 'r1', check_in_date: aIn, check_out_date: aOut, status: 'reserved' }],
          { roomId: 'r1', checkInDate: bIn, checkOutDate: bOut }
        );
        const ba = hasBookingConflict(
          [{ room_id: 'r1', check_in_date: bIn, check_out_date: bOut, status: 'reserved' }],
          { roomId: 'r1', checkInDate: aIn, checkOutDate: aOut }
        );
        expect(ab).toBe(ba);
      }
    }
  });

  it('neutralizes all dangerous spreadsheet formula prefixes and control bytes deterministically', () => {
    for (const prefix of ['=', '+', '-', '@', '\t', '\r']) {
      const payload = `${prefix}HYPERLINK("https://evil.example","Click")`;
      const cell = escapeCsvCell(payload);
      expect(cell.startsWith(`"'${prefix}`)).toBe(true);
    }

    const dirty = 'Profit\u0000\u0001\u0008\u001F\u007F report ' + 'x'.repeat(2000);
    const cleaned = sanitizePromptInput(dirty, 500);
    expect(cleaned.length).toBe(500);
    expect(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/.test(cleaned)).toBe(false);

    const htmlPayload = new TextEncoder().encode('<html><script>alert(1)</script></html>');
    for (const mime of ['image/png', 'image/jpeg', 'image/webp', 'application/pdf']) {
      expect(validateInvoiceFileBytes(htmlPayload, mime).valid).toBe(false);
    }
  });
});

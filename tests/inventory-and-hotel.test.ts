import { describe, expect, it } from 'vitest';
import { hasBookingConflict } from '@/lib/hotel/conflicts';
import { analyzeSmartInventory } from '@/lib/ai/smart-inventory';
import { computeBusinessHealthScore } from '@/lib/ai/health-score';
import { createInvoiceSchema, stockAdjustmentSchema } from '@/lib/validation/schemas';

describe('Inventory Rules, Booking Conflicts & Deterministic Intelligence', () => {
  it('validates positive quantities and rejects zero/invalid stock adjustments', () => {
    expect(() =>
      stockAdjustmentSchema.parse({
        productId: '550e8400-e29b-41d4-a716-446655440000',
        quantityDelta: 0,
        movementType: 'adjustment',
      })
    ).toThrow();

    expect(() =>
      createInvoiceSchema.parse({
        items: [
          {
            description: 'Item',
            quantity: -2,
            unitPricePaise: 1000,
          },
        ],
      })
    ).toThrow();
  });

  it('prevents overlapping hotel bookings while allowing same-day turnover', () => {
    const existing = [
      {
        room_id: 'room-101',
        check_in_date: '2026-12-10',
        check_out_date: '2026-12-12',
        status: 'reserved',
      },
      {
        room_id: 'room-101',
        check_in_date: '2026-12-15',
        check_out_date: '2026-12-18',
        status: 'cancelled',
      },
    ];

    // Overlapping stay
    expect(
      hasBookingConflict(existing, {
        roomId: 'room-101',
        checkInDate: '2026-12-11',
        checkOutDate: '2026-12-14',
      })
    ).toBe(true);

    // Adjacent check-in on previous check-out day (allowed)
    expect(
      hasBookingConflict(existing, {
        roomId: 'room-101',
        checkInDate: '2026-12-12',
        checkOutDate: '2026-12-14',
      })
    ).toBe(false);

    // Overlap against cancelled booking (allowed)
    expect(
      hasBookingConflict(existing, {
        roomId: 'room-101',
        checkInDate: '2026-12-15',
        checkOutDate: '2026-12-17',
      })
    ).toBe(false);

    // Different room (allowed)
    expect(
      hasBookingConflict(existing, {
        roomId: 'room-102',
        checkInDate: '2026-12-10',
        checkOutDate: '2026-12-12',
      })
    ).toBe(false);
  });

  it('classifies reorder urgent, fast moving, and dead stock accurately', () => {
    const now = new Date('2026-12-08T00:00:00Z');
    const result = analyzeSmartInventory(
      [
        {
          id: 'p1',
          name: 'Maggi',
          sku: 'MAG',
          cost_price_paise: 1000,
          selling_price_paise: 1400,
          stock_quantity: 4,
          min_stock: 10,
          is_service: false,
          supplier_id: null,
        },
        {
          id: 'p2',
          name: 'Slow Toaster',
          sku: 'TOAST',
          cost_price_paise: 100000,
          selling_price_paise: 140000,
          stock_quantity: 12,
          min_stock: 2,
          is_service: false,
          supplier_id: null,
        },
      ],
      [
        {
          id: 'inv1',
          invoice_number: 'INV-1',
          status: 'paid',
          subtotal_paise: 42000,
          tax_paise: 5040,
          discount_paise: 0,
          total_paise: 47040,
          paid_paise: 47040,
          balance_paise: 0,
          issued_at: '2026-12-05T10:00:00Z',
          customer_id: null,
        },
      ],
      [
        {
          invoice_id: 'inv1',
          product_id: 'p1',
          description: 'Maggi',
          quantity: 30,
          cost_price_paise: 1000,
          line_total_paise: 47040,
          gst_rate_bps: 1200,
          tax_paise: 5040,
        },
      ],
      [],
      now
    );

    expect(result.reorderRecommendations.map((r) => r.productId)).toContain('p1');
    expect(result.deadStock.map((d) => d.productId)).toContain('p2');
    expect(result.fastMoving[0]?.productId).toBe('p1');
  });

  it('computes deterministic 0-100 Business Health Score', () => {
    const report = computeBusinessHealthScore({
      summary30d: {
        revenuePaise: 5000000,
        grossMarginBps: 3500,
        netMarginBps: 2200,
        expensesPaise: 650000,
        pendingReceivablePaise: 200000,
        deltas: { salesPct: 18 },
      },
      products: [
        { stock_quantity: 25, min_stock: 5, is_service: false },
        { stock_quantity: 15, min_stock: 5, is_service: false },
      ],
      deadStockCount: 0,
    });

    expect(report.overallScore).toBeGreaterThanOrEqual(80);
    expect(report.overallScore).toBeLessThanOrEqual(100);
    expect(report.dimensions).toHaveLength(5);
  });
});

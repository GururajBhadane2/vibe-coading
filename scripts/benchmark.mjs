import { performance } from 'node:perf_hooks';
import { calculateInvoiceTotals } from '../src/lib/money.ts';
import { computeBusinessHealthScore } from '../src/lib/ai/health-score.ts';
import { hasBookingConflict } from '../src/lib/hotel/conflicts.ts';

function measure(name, count, fn) {
  fn(); // warmup
  const times = Array.from({ length: 10 }, () => {
    const start = performance.now();
    fn();
    return Number((performance.now() - start).toFixed(3));
  }).sort((a, b) => a - b);

  const medianMs = Number(((times[4] + times[5]) / 2).toFixed(3));
  console.log(
    JSON.stringify({
      benchmark: name,
      items: count,
      node: process.version,
      platform: process.platform,
      warmups: 1,
      samples: 10,
      medianMs,
      minMs: times[0],
      maxMs: times[9],
    })
  );
}

const invoiceItems = Array.from({ length: 1000 }, (_, i) => ({
  quantity: (i % 5) + 1,
  unitPricePaise: 12500 + (i % 17) * 500,
  costPricePaise: 8500 + (i % 13) * 300,
  gstRateBps: [0, 500, 1200, 1800, 2800][i % 5],
  discountPaise: (i % 4) * 100,
}));

const products = Array.from({ length: 2000 }, (_, i) => ({
  stock_quantity: i % 20,
  min_stock: 5,
  is_service: false,
}));

const bookings = Array.from({ length: 1000 }, (_, i) => ({
  room_id: `room-${i % 25}`,
  check_in_date: `2026-12-${String((i % 20) + 1).padStart(2, '0')}`,
  check_out_date: `2026-12-${String((i % 20) + 3).padStart(2, '0')}`,
  status: i % 5 === 0 ? 'cancelled' : 'reserved',
}));

measure('calculateInvoiceTotals (1,000 line items)', invoiceItems.length, () => {
  calculateInvoiceTotals(invoiceItems, 5000, 1000000);
});

measure('computeBusinessHealthScore (2,000 SKUs)', products.length, () => {
  computeBusinessHealthScore({
    summary30d: {
      revenuePaise: 12500000,
      grossMarginBps: 3200,
      netMarginBps: 1850,
      expensesPaise: 2400000,
      pendingReceivablePaise: 650000,
      deltas: { salesPct: 14 },
    },
    products,
    deadStockCount: 18,
  });
});

measure('hasBookingConflict scan (1,000 reservations)', bookings.length, () => {
  hasBookingConflict(bookings, {
    roomId: 'room-12',
    checkInDate: '2026-12-15',
    checkOutDate: '2026-12-17',
  });
});

/**
 * Integer-paise financial arithmetic engine for BizOS AI.
 * All monetary amounts are stored and calculated in integer paise (₹1 = 100 paise).
 * Floating-point arithmetic is never used for financial totals.
 */

export type InvoiceStatus = 'paid' | 'partial' | 'credit' | 'cancelled';

export interface LineItemInput {
  quantity: number;
  unitPricePaise: number;
  costPricePaise?: number;
  gstRateBps: number;
  discountPaise?: number;
}

export interface LineItemCalculated {
  basePaise: number;
  taxPaise: number;
  discountPaise: number;
  lineTotalPaise: number;
  cogsPaise: number;
}

export interface InvoiceTotalsCalculated {
  subtotalPaise: number;
  taxPaise: number;
  discountPaise: number;
  totalPaise: number;
  paidPaise: number;
  balancePaise: number;
  status: Exclude<InvoiceStatus, 'cancelled'>;
  totalCogsPaise: number;
}

function assertSafeInteger(value: number, label: string): number {
  if (!Number.isFinite(value) || !Number.isInteger(value)) {
    throw new Error(`${label} must be a finite integer in paise`);
  }
  return value;
}

/**
 * Converts a user-entered Rupee amount (string or number) to integer paise.
 * Rounds only at the input parsing boundary.
 */
export function rupeesToPaise(input: number | string): number {
  if (typeof input === 'string') {
    const cleaned = input.replace(/[₹,\s]/g, '').trim();
    if (cleaned === '') return 0;
    const match = /^(-?\d+)(?:\.(\d{1,}))?$/.exec(cleaned);
    if (!match) {
      throw new Error(`Invalid currency amount: "${input}"`);
    }
    const sign = match[1].startsWith('-') ? -1 : 1;
    const whole = Math.abs(parseInt(match[1], 10));
    const fracRaw = (match[2] ?? '').padEnd(3, '0');
    const paiseTwo = parseInt(fracRaw.slice(0, 2), 10);
    const roundUp = parseInt(fracRaw[2] ?? '0', 10) >= 5 ? 1 : 0;
    return sign * (whole * 100 + paiseTwo + roundUp);
  }
  if (!Number.isFinite(input)) {
    throw new Error('Currency amount must be finite');
  }
  return Math.round(input * 100);
}

/**
 * Formats integer paise into Indian Rupee notation (e.g. ₹18,450 or ₹18,450.50).
 */
export function formatINR(
  paise: number,
  options: { showPaise?: boolean; compact?: boolean } = {}
): string {
  const safePaise = Number.isFinite(paise) ? Math.trunc(paise) : 0;
  const negative = safePaise < 0;
  const absPaise = Math.abs(safePaise);

  if (options.compact) {
    const rupees = absPaise / 100;
    if (rupees >= 10000000) {
      return `${negative ? '-' : ''}₹${(rupees / 10000000).toFixed(2)}Cr`;
    }
    if (rupees >= 100000) {
      return `${negative ? '-' : ''}₹${(rupees / 100000).toFixed(2)}L`;
    }
    if (rupees >= 1000) {
      return `${negative ? '-' : ''}₹${(rupees / 1000).toFixed(1)}k`;
    }
  }

  const wholeRupees = Math.trunc(absPaise / 100);
  const remPaise = absPaise % 100;
  const formattedWhole = new Intl.NumberFormat('en-IN').format(wholeRupees);

  if (options.showPaise || remPaise !== 0) {
    return `${negative ? '-' : ''}₹${formattedWhole}.${remPaise.toString().padStart(2, '0')}`;
  }
  return `${negative ? '-' : ''}₹${formattedWhole}`;
}

/**
 * Computes integer-paise line totals using basis-point GST (18% = 1800 bps).
 * Uses integer division with half-up rounding to avoid IEEE-754 drift.
 */
export function calculateLineItemTotals(item: LineItemInput): LineItemCalculated {
  if (!Number.isFinite(item.quantity) || item.quantity <= 0) {
    throw new Error('Line item quantity must be positive');
  }
  const unitPrice = assertSafeInteger(item.unitPricePaise, 'unitPricePaise');
  const costPrice = assertSafeInteger(item.costPricePaise ?? 0, 'costPricePaise');
  const gstBps = assertSafeInteger(item.gstRateBps, 'gstRateBps');
  const itemDiscount = assertSafeInteger(item.discountPaise ?? 0, 'discountPaise');

  if (unitPrice < 0 || costPrice < 0 || gstBps < 0 || gstBps > 5000 || itemDiscount < 0) {
    throw new Error('Line item monetary values cannot be negative or out of bounds');
  }

  // Scale quantity to integer milli-units (supports up to 3 decimal places like 0.250 kg)
  const qtyMilli = Math.round(item.quantity * 1000);
  const grossPaise = Math.trunc((qtyMilli * unitPrice + 500) / 1000);
  const basePaise = Math.max(0, grossPaise - itemDiscount);
  const taxPaise = Math.trunc((basePaise * gstBps + 5000) / 10000);
  const lineTotalPaise = basePaise + taxPaise;
  const cogsPaise = Math.trunc((qtyMilli * costPrice + 500) / 1000);

  return {
    basePaise,
    taxPaise,
    discountPaise: itemDiscount,
    lineTotalPaise,
    cogsPaise,
  };
}

/**
 * Computes full invoice totals in integer paise.
 */
export function calculateInvoiceTotals(
  items: LineItemInput[],
  invoiceDiscountPaise = 0,
  paidPaise = 0
): InvoiceTotalsCalculated {
  if (items.length === 0) {
    throw new Error('Invoice must contain at least one item');
  }
  const discount = assertSafeInteger(invoiceDiscountPaise, 'invoiceDiscountPaise');
  const rawPaid = assertSafeInteger(paidPaise, 'paidPaise');
  if (discount < 0 || rawPaid < 0) {
    throw new Error('Discount and paid amount cannot be negative');
  }

  let subtotalPaise = 0;
  let taxPaise = 0;
  let totalCogsPaise = 0;

  for (const item of items) {
    const line = calculateLineItemTotals(item);
    subtotalPaise += line.basePaise;
    taxPaise += line.taxPaise;
    totalCogsPaise += line.cogsPaise;
  }

  const totalPaise = Math.max(0, subtotalPaise + taxPaise - discount);
  const effectivePaid = Math.min(rawPaid, totalPaise);
  const balancePaise = totalPaise - effectivePaid;

  let status: Exclude<InvoiceStatus, 'cancelled'> = 'credit';
  if (balancePaise === 0) {
    status = 'paid';
  } else if (effectivePaid > 0) {
    status = 'partial';
  }

  return {
    subtotalPaise,
    taxPaise,
    discountPaise: discount,
    totalPaise,
    paidPaise: effectivePaid,
    balancePaise,
    status,
    totalCogsPaise,
  };
}

export function calculateProfitMetrics(
  revenuePaise: number,
  cogsPaise: number,
  expensesPaise: number
) {
  const rev = assertSafeInteger(revenuePaise, 'revenuePaise');
  const cogs = assertSafeInteger(cogsPaise, 'cogsPaise');
  const exp = assertSafeInteger(expensesPaise, 'expensesPaise');

  const grossProfitPaise = rev - cogs;
  const netProfitPaise = grossProfitPaise - exp;
  const grossMarginBps = rev > 0 ? Math.trunc((grossProfitPaise * 10000) / rev) : 0;
  const netMarginBps = rev > 0 ? Math.trunc((netProfitPaise * 10000) / rev) : 0;

  return {
    grossProfitPaise,
    netProfitPaise,
    grossMarginBps,
    netMarginBps,
  };
}

export function bpsToPercentLabel(bps: number): string {
  const pct = bps / 100;
  return `${Number.isInteger(pct) ? pct.toFixed(0) : pct.toFixed(1)}%`;
}

# Testing Documentation — BizOS AI

## Automated Test Suite (Vitest)

Run all tests:

```bash
pnpm test
```

### Covered Test Suites

1. **`tests/money-and-billing.test.ts`**
   - Rupee-to-paise integer parsing without IEEE-754 floating-point drift (`"19.99"`, `"0.1" + "0.2"`, `"₹18,450.50"`).
   - Indian numbering formatter (`formatINR`).
   - Basis-point GST calculations (`0%`, `5%`, `12%`, `18%`, `28%`).
   - Full invoice totals for `paid`, `partial`, and `credit` statuses with discounts.
   - Gross profit and net profit margin calculations.

2. **`tests/inventory-and-hotel.test.ts`**
   - Zero/negative quantity rejection in Zod schemas (`stockAdjustmentSchema`, `createInvoiceSchema`).
   - Hotel booking overlap detection (`hasBookingConflict`) — blocks overlapping stays, allows same-day checkout/checkin turnover, ignores cancelled bookings.
   - Smart Inventory classification (`reorder_urgent`, `fast_moving`, `dead_stock`).
   - Deterministic 0–100 Business Health Score across all 5 weighted pillars.

3. **`tests/security-and-isolation.test.ts`**
   - CSRF same-origin enforcement (`assertSameOrigin`).
   - Magic-byte file signature validation (`validateInvoiceFileBytes`) rejecting spoofed HTML/script uploads masquerading as PNG/PDF.
   - CSV formula injection neutralization (`escapeCsvCell`).
   - AI prompt control-character sanitization (`sanitizePromptInput`).
   - Per-user/business sliding-window rate limiter (`checkRateLimit`).
   - Authentication (`401`) and cross-business IDOR rejection (`403`) in `requireBusinessContext`.
   - Missing `GEMINI_API_KEY` graceful `AiConfigurationError`.
   - Strict Zod validation of Gemini Vision extracted invoice JSON (`extractedInvoiceSchema`).

## Static Checks & Production Build

```bash
pnpm typecheck
pnpm lint
pnpm build
```

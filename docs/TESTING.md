# Testing Documentation — BizOS AI

## Verification Pipeline

Run the full verification pipeline (strict TypeScript, zero-warning ESLint, all 6 Vitest suites, and production Next.js build):

```bash
pnpm run verify
```

Run performance benchmarks for core financial, health-score, and booking engines:

```bash
pnpm benchmark
```

### Covered Test Suites (6 Files · 32 Tests)

1. **`tests/money-and-billing.test.ts`** (5 tests)
   - Rupee-to-paise integer parsing without IEEE-754 floating-point drift (`"19.99"`, `"0.1" + "0.2"`, `"₹18,450.50"`).
   - Indian numbering formatter (`formatINR`).
   - Basis-point GST calculations (`0%`, `5%`, `12%`, `18%`, `28%`).
   - Full invoice totals for `paid`, `partial`, and `credit` statuses with discounts.
   - Gross profit and net profit margin calculations.

2. **`tests/inventory-and-hotel.test.ts`** (4 tests)
   - Zero/negative quantity rejection in Zod schemas (`stockAdjustmentSchema`, `createInvoiceSchema`).
   - Hotel booking overlap detection (`hasBookingConflict`) — blocks overlapping stays, allows same-day checkout/checkin turnover, ignores cancelled bookings.
   - Smart Inventory classification (`reorder_urgent`, `fast_moving`, `dead_stock`).
   - Deterministic 0–100 Business Health Score across all 5 weighted pillars.

3. **`tests/security-and-isolation.test.ts`** (9 tests)
   - CSRF same-origin enforcement (`assertSameOrigin`).
   - Magic-byte file signature validation (`validateInvoiceFileBytes`) rejecting spoofed HTML/script uploads masquerading as PNG/PDF.
   - CSV formula injection neutralization (`escapeCsvCell`).
   - AI prompt control-character sanitization (`sanitizePromptInput`).
   - Per-user/business sliding-window rate limiter (`checkRateLimit`).
   - Authentication (`401`) and cross-business IDOR rejection (`403`) in `requireBusinessContext`.
   - Missing `GEMINI_API_KEY` graceful `AiConfigurationError`, fenced JSON parsing (`parseGeminiJsonResponse`), `404` model fallback (`gemini-3.5-flash-lite`), and `handleApiError` HTTP status mapping (`503`/`429`).
   - Strict Zod validation of Gemini Vision extracted invoice JSON (`extractedInvoiceSchema`).

4. **`tests/local-open-workspace.test.ts`** (4 tests)
   - Local open-workspace hydration for business memberships and nested recipe/ingredient relations.
   - Atomic invoice creation (`create_invoice_atomic`), stock deduction, and partial payment collection (`record_invoice_payment_atomic`).
   - Overlapping hotel reservation conflict rejection (`create_booking_atomic`).
   - Multi-business onboarding (`create_business_with_onboarding`) and atomic supplier invoice settlement (`record_supplier_payment_atomic`).

5. **`tests/invariants.test.ts`** (5 tests)
   - Exhaustive integer-paise conservation invariants across GST slabs, fractional quantities, discounts, and payment caps.
   - Currency formatting round-trip identity (`formatINR` ↔ `rupeesToPaise`).
   - Business Health Score pillar (`[0, 20]`) and total sum (`[0, 100]`) bounds.
   - Hotel interval overlap symmetry and checkout/checkin boundary invariants.
   - Exhaustive spreadsheet formula prefix neutralization (`=`, `+`, `-`, `@`, `\t`, `\r`) and magic-byte spoof rejection.

6. **`tests/api-contracts.test.ts`** (5 tests)
   - Mandatory HTTP security headers (`X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Strict-Transport-Security`, `Content-Security-Policy`, `Referrer-Policy`) and `poweredByHeader: false` in `next.config.ts`.
   - Runtime readiness contract on `GET /api/health`.
   - CSRF rejection (`403`) and atomic invoice creation (`201`) + listing (`200`) on `/api/invoices`.
   - Business-scoped JSON backup export on `GET /api/backup/export`.
   - Explicit `503 GEMINI_UNCONFIGURED` contract on `POST /api/ai/status` when key is unset.

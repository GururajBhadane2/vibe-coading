# Verification Report — BizOS AI

Updated after implementing the strict verification pipeline, domain invariant tests, API contract assertions, performance benchmarks, and modal/navigation accessibility controls. See [AUDIT.md](AUDIT.md) for the scored assessment and [SECURITY.md](SECURITY.md) for trust boundaries.

## Required Complete Checks

Run the full verification pipeline:

```bash
pnpm run verify
```

`pnpm run verify` runs:
1. `pnpm typecheck` (`tsc --noEmit` with `strict: true`, `noUnusedLocals: true`, `noUnusedParameters: true`)
2. `pnpm lint` (`eslint . --max-warnings 0` with `no-eval`, `no-implied-eval`, and `eqeqeq: ["error", "always"]`)
3. `pnpm test` (`vitest run` with `passWithNoTests: false`)
4. `pnpm build` (`next build` production compilation across all 45 App Router routes)

### Suite Inventory (**6 test files, 32 tests passing**)

- [money-and-billing.test.ts](tests/money-and-billing.test.ts) (**5 tests**): rupee-to-paise parsing, Indian numbering (`formatINR`), basis-point GST, invoice status math (`paid`, `partial`, `credit`), gross/net margin math.
- [inventory-and-hotel.test.ts](tests/inventory-and-hotel.test.ts) (**4 tests**): Zod positive-quantity validation, hotel booking conflict boundaries, smart inventory classification, 5-pillar Business Health Score.
- [security-and-isolation.test.ts](tests/security-and-isolation.test.ts) (**9 tests**): CSRF same-origin checks, magic-byte file verification, CSV formula neutralization, prompt sanitization, rate limiting, `401`/`403` IDOR rejection, missing-key `AiConfigurationError`, fenced JSON parsing + `404` model fallback + `handleApiError` status mapping, strict `extractedInvoiceSchema` validation.
- [local-open-workspace.test.ts](tests/local-open-workspace.test.ts) (**4 tests**): local workspace membership & nested recipe hydration, atomic invoice creation + stock deduction + partial payment, overlapping hotel booking rejection, multi-business onboarding + atomic supplier settlement.
- [invariants.test.ts](tests/invariants.test.ts) (**5 tests**): integer-paise conservation laws across GST slabs/fractional quantities/discounts/payment ratios, `formatINR` ↔ `rupeesToPaise` round-trip, `[0, 20]` pillar and `[0, 100]` total Health Score bounds, hotel interval overlap symmetry, exhaustive CSV formula prefix neutralization & magic-byte spoof rejection.
- [api-contracts.test.ts](tests/api-contracts.test.ts) (**5 tests**): `next.config.ts` security headers + `poweredByHeader: false`, `GET /api/health` readiness payload, `POST /api/invoices` CSRF rejection (`403`) + atomic creation (`201`) + `GET /api/invoices`, `GET /api/backup/export` JSON export contract, and `POST /api/ai/status` unconfigured `503` contract.

## Observed Benchmark Measurements (`pnpm benchmark`)

Node `v24.19.0` on `win32`, 1 warmup + 10 timed samples per workload (`scripts/benchmark.mjs`):

| Workload | Items | Median | Min | Max |
| --- | ---: | ---: | ---: | ---: |
| `calculateInvoiceTotals` | 1,000 line items | 0.954 ms | 0.353 ms | 3.819 ms |
| `computeBusinessHealthScore` | 2,000 SKUs | 0.763 ms | 0.312 ms | 1.559 ms |
| `hasBookingConflict` scan | 1,000 reservations | 0.118 ms | 0.093 ms | 0.459 ms |

## Repaired Failures Observed During Hardening

- **Deprecated Gemini model `404`**: `gemini-2.5-flash` returned `404 NOT_FOUND` for the active key. Updated default model to `gemini-3.5-flash-lite`, added fenced-JSON cleanup, and implemented `404`/`503` model fallback in [gemini.ts](src/lib/ai/gemini.ts).
- **React 19 ESLint effect warning**: Reading `?tab=` via `useEffect` triggered `react-hooks/set-state-in-effect`. Replaced with server `searchParams` resolution in [intelligence/page.tsx](src/app/intelligence/page.tsx).
- **Vitest `cookies()` context**: Direct route handler contract tests initially threw outside Next.js request scope; resolved cleanly by mocking `next/headers` in [api-contracts.test.ts](tests/api-contracts.test.ts).

## Unverified / Manual Scope

- **Remote hosting & Supabase Cloud**: No remote Vercel deployment or GitHub Actions CI run has been executed in this session; `NEXT_PUBLIC_SUPABASE_URL` in `.env.local` remains placeholder so runtime storage uses the local workspace database (`storageMode: "local"`).
- **Cross-browser E2E & assistive tech**: Headless Chromium/Firefox/WebKit Playwright suites and human screen-reader/zoom audits are not executed automatically in this workspace.

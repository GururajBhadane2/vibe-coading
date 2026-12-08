# BizOS AI Security Model

BizOS AI separates untrusted browser input, server-side route handlers, transactional ledger storage (local JSON store or Supabase PostgreSQL with Row Level Security), and server-only Google Gemini API calls.

## Trust Boundaries and Controls

| Boundary | Control | Verification |
| --- | --- | --- |
| Mutating HTTP requests (CSRF) | `assertSameOrigin` checks `Host` against `Origin` / `Referer` on all non-GET/HEAD/OPTIONS API calls via `requireProtectedApi` | `rejects cross-origin mutating requests` in [security-and-isolation.test.ts](tests/security-and-isolation.test.ts) & [api-contracts.test.ts](tests/api-contracts.test.ts) |
| Tenant & business isolation | When Supabase is configured, `requireBusinessContext` verifies `supabase.auth.getUser()` and checks `business_members` membership (`401`/`403`) alongside Postgres RLS (`is_business_member`); in Open Access local mode, unknown `requestedBusinessId` is rejected with `403` | `rejects unauthenticated requests and cross-business IDOR access` in [security-and-isolation.test.ts](tests/security-and-isolation.test.ts) |
| API rate & AI quota abuse | Sliding-window in-memory limiter (`checkRateLimit`) per user/business/endpoint + daily `ai_usage_logs` cap (`AiQuotaError` → `429`) | `enforces sliding-window rate limits` & `handleApiError` tests in [security-and-isolation.test.ts](tests/security-and-isolation.test.ts) |
| File uploads (Invoice OCR) | Strict allowlist (`PNG`, `JPEG`, `WEBP`, `PDF`), 5 MB cap (`MAX_INVOICE_UPLOAD_BYTES`), and binary magic-byte header validation (`validateInvoiceFileBytes`); human verification required before DB write | `validates uploaded invoice file magic bytes` in [security-and-isolation.test.ts](tests/security-and-isolation.test.ts) & [invariants.test.ts](tests/invariants.test.ts) |
| Spreadsheet exports (CSV) | `escapeCsvCell` prefixes `=`, `+`, `-`, `@`, `\t`, `\r` with `'` and doubles embedded quotes (CWE-1236 defense) | `neutralizes CSV formula injection payloads` in [security-and-isolation.test.ts](tests/security-and-isolation.test.ts) & [invariants.test.ts](tests/invariants.test.ts) |
| AI prompt & structured output | `sanitizePromptInput` strips ASCII control characters and bounds length; `@google/genai` runs server-side only; outputs are parsed and validated with Zod (`copilotResponseSchema`, `extractedInvoiceSchema`) | Prompt sanitization, fenced JSON parsing, fallback, and Zod schema tests in [security-and-isolation.test.ts](tests/security-and-isolation.test.ts) |
| HTTP security headers | [next.config.ts](next.config.ts) disables `X-Powered-By` and sets `Strict-Transport-Security`, `Content-Security-Policy`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy` | Security header contract test in [api-contracts.test.ts](tests/api-contracts.test.ts) |
| Secret & local data hygiene | `.env*` and `.bizos-local-db.json` are excluded in [.gitignore](.gitignore); `GEMINI_API_KEY` and `SUPABASE_SERVICE_ROLE_KEY` are never prefixed with `NEXT_PUBLIC_` | Static config inspection & `getServerEnvStatus()` separation in [env.ts](src/lib/env.ts) |

## Remaining Limits

- **Rate limiting scope**: `checkRateLimit` uses an in-memory map per server instance; horizontally scaled serverless deployments should back rate limits with Redis/Upstash or edge WAF rules.
- **Open Access local mode**: When `NEXT_PUBLIC_SUPABASE_URL` is unconfigured, authentication is intentionally bypassed so anyone can explore the workspace openly (`storageMode: "local"`). Production multi-tenant deployments should supply live Supabase credentials and apply [001_initial_schema.sql](supabase/migrations/001_initial_schema.sql) and [002_rls_and_rpcs.sql](supabase/migrations/002_rls_and_rpcs.sql).
- **Hosted headers & browser E2E**: Security headers are verified against `next.config.ts` configuration; deployed TLS/HSTS headers and full multi-browser Playwright runs require a live hosted check and browser binary installation.

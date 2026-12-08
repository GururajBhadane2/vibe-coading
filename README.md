# BizOS AI — AI-Powered Business Operating System for Small Businesses in India

> **"Manage Smarter. Grow Faster. Powered by AI."**  
> Submission for **Campus & Industries | Build Smarter Ecosystems**

---

## 1. Problem Statement & Chosen Vertical

- **Problem Statement**: *Campus & Industries | Build Smarter Ecosystems*
- **Chosen Vertical**: **Industries** — Business Growth, Workflow Automation, Business Analytics, Inventory Management, Productivity, and Intelligent Decision-Making for Indian Small Businesses (MSMEs).

### The Problem
Small businesses across India—local retail/kirana stores, boutique hotels, cafés/restaurants, and wholesale suppliers—run daily operations on fragmented spreadsheets, paper ledgers, or disconnected point-of-sale tools. Because billing, inventory, credit receivables, expenses, and payables live in silos, owners lack real-time visibility into true net profit, stock-out risks, overdue credit, and actionable growth levers.

### The Solution
**BizOS AI** unifies core operations and AI decision intelligence in one multi-tenant SaaS platform:
- **Shared Core Operations**: 5-step onboarding, integer-paise GST billing (`create_invoice_atomic`), real-time inventory ledger with negative-stock prevention, customer credit tracking, expense analytics, and P&L / GST reporting.
- **Industry-Specific Modules** (enabled dynamically per business type and toggleable in Settings):
  - **Retail**: Unsold/dead stock capital analysis, customer credit aging, SKU profitability, and reorder queue.
  - **Hotel**: Room status board, conflict-free reservations (`create_booking_atomic`), check-in/out linked to shared billing, housekeeping queue, and AI 7-day occupancy forecasting.
  - **Café / Restaurant**: Floor table management, live Kitchen Display System (KDS), recipe BOM food-cost % calculation, dish profitability, and AI menu engineering recommendations.
  - **Supplier**: Vendor directory, purchase bills, overdue payment prioritization, and atomic part payments.
- **BizOS Intelligence (`/intelligence`)**:
  - **AI Business Copilot & Voice Assistant**: Conversational + Web Speech voice Q&A strictly grounded in the authenticated business's PostgreSQL data using Google Gemini structured JSON.
  - **Deterministic Business Health Score (0–100)**: Transparent scoring across Sales Growth, Profit Margins, Inventory Turnover, Pending Payments, and Expense Management.
  - **AI Sales Forecasting**: Daily, weekly, and monthly revenue estimates with confidence bands and product demand forecasts.
  - **AI Smart Inventory**: Sales velocity, stock-out date prediction, dead-stock detection, and approval-gated reorder recommendations.
  - **AI Invoice Scanner**: Gemini Vision extraction for PNG/JPEG/WEBP/PDF purchase bills into an editable verification screen (never auto-saves unverified data).
  - **Customer Intelligence & Daily Business Report**: VIPs, inactive buyers, pending payment risks, and daily executive alerts.

---

## 2. Approach & Architecture

1. **Multi-Tenant Isolation by Default**: Every business-owned record carries `business_id` and is protected by PostgreSQL **Row Level Security (RLS)** (`is_business_member(business_id)`). Anonymous table privileges are revoked.
2. **Integer-Paise Financial Engine (`src/lib/money.ts`)**: All monetary amounts are stored as `BIGINT` paise (`₹1 = 100 paise`) and computed with integer arithmetic and basis-point GST (`0%–28%`) to prevent IEEE-754 floating-point drift.
3. **Atomic PostgreSQL RPCs (`supabase/migrations/002_rls_and_rpcs.sql`)**: Billing + stock deduction, partial payment collection, hotel booking conflict checks, and supplier settlements execute transactionally inside `SECURITY DEFINER` RPCs with `auth.uid()` verification and row locking (`FOR UPDATE`).
4. **Zero-Hallucination Grounded AI**: Server-side `@google/genai` calls receive a strictly scoped snapshot of the active business only, enforce Zod schemas on outputs, log usage in `ai_usage_logs`, and surface explicit setup notices when `GEMINI_API_KEY` is unconfigured.

---

## 3. Technology Stack

| Layer | Technology |
| :--- | :--- |
| **Frontend** | Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4, Lucide React, Recharts |
| **Backend & Validation** | Next.js Route Handlers, Server Components, Zod v4 |
| **Database & Auth** | Supabase PostgreSQL (27 normalized tables), Supabase Auth (`@supabase/ssr`), Row Level Security (RLS) |
| **AI & Vision** | Google Gemini API (`@google/genai`), Web Speech API (Voice Assistant) |
| **Testing & Quality** | Vitest, ESLint, TypeScript `tsc --noEmit` |
| **Deployment** | GitHub (single `main` branch, `< 10 MB`), Vercel (`bom1`), Supabase Cloud |

---

## 4. Assumptions

- **Currency & Tax System**: Defaults to Indian Rupee (`INR`, integer paise) and Indian GST slabs (`0%`, `5%`, `12%`, `18%`, `28%`) with optional 15-character GSTIN validation.
- **Demo Mode Isolation**: Sample data generation in `/settings` explicitly marks the business with `is_demo = true` and `Sample Demo Mode` badges, and never mixes demo data into production records.
- **External Credentials**: Live database persistence requires a Supabase project (with migrations applied), and AI Copilot / Vision Invoice Scanner require a server-side `GEMINI_API_KEY`. Deterministic analytics (Health Score, Forecasting, Smart Inventory, Customer Intelligence, Daily Report) continue working transparently regardless of Gemini key presence.
- **Voice Assistant**: Uses browser Web Speech API (`SpeechRecognition` / `speechSynthesis`), supported in modern Chromium-based browsers over HTTPS / `localhost`.

---

## 5. Security, Testing & Judge Verification

### High-Security Controls
- **Authentication & Authorization**: `supabase.auth.getUser()` verification in Next.js `proxy.ts` and API guards (`requireProtectedApi`), preventing cross-business IDOR/BOLA.
- **CSRF Defense**: Same-origin `Origin`/`Referer` verification (`assertSameOrigin`) on mutating API routes.
- **Upload & Export Protection**: Magic-byte binary signature validation (`PNG`, `JPEG`, `WEBP`, `PDF`) + 5 MB cap on invoice uploads; CSV formula-injection neutralization (`escapeCsvCell`).
- **HTTP Security Headers**: `Strict-Transport-Security`, `Content-Security-Policy`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, `poweredByHeader: false`.
- **Rate Limiting & Secret Hygiene**: Per-user/business sliding-window rate limits + daily AI quotas; `.env*` gitignored with placeholder-only `.env.example`.

### Automated Tests & Verification
```bash
pnpm typecheck   # 0 TypeScript errors
pnpm test        # 17/17 Vitest tests passing (money/GST, booking conflicts, inventory, security/IDOR)
pnpm lint        # 0 ESLint errors/warnings
pnpm build       # Production Next.js build verified across all 44 routes
```

See [docs/TESTING.md](docs/TESTING.md) and [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

---

## 6. Quick Start

```bash
pnpm install
cp .env.example .env.local
# Add NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY, GEMINI_API_KEY
# Apply supabase/migrations/001_initial_schema.sql and 002_rls_and_rpcs.sql in Supabase SQL Editor
pnpm dev
```

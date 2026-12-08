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
**BizOS AI** unifies core operations and AI decision intelligence in one multi-tenant SaaS platform with zero-friction open workspace onboarding:
- **Shared Core Operations**: 5-step onboarding, integer-paise GST billing (`create_invoice_atomic`), real-time inventory ledger with negative-stock prevention, customer credit tracking, expense analytics, and P&L / GST reporting.
- **Industry-Specific Modules** (enabled dynamically per business and toggleable in Settings):
  - **Retail (`/modules/retail`)**: Unsold/dead stock capital analysis, customer credit aging, SKU profitability, and reorder queue.
  - **Hotel (`/modules/hotel`)**: Room status board, conflict-free reservations (`create_booking_atomic`), check-in/out linked to shared billing, housekeeping queue, and AI 7-day occupancy forecasting.
  - **Café / Restaurant (`/modules/cafe`)**: Floor table management, live Kitchen Display System (KDS), recipe BOM food-cost % calculation, dish profitability, and menu engineering.
  - **Supplier (`/modules/supplier`)**: Vendor directory, purchase bills, overdue payment prioritization, and atomic part payments (`record_supplier_payment_atomic`).
- **BizOS Intelligence (`/intelligence`)**:
  - **AI Business Copilot & Voice Assistant**: Conversational + Web Speech voice Q&A strictly grounded in the business's ledger using Google Gemini (`gemini-3.5-flash-lite` with automatic fallback) and structured JSON output.
  - **Live AI Connection Verifier (`/api/ai/status`)**: One-click latency & model check directly from the AI Hub.
  - **Deterministic Business Health Score (0–100)**: Transparent 5-pillar scoring across Sales Growth, Profit Margins, Inventory Turnover, Pending Payments, and Expense Management.
  - **AI Sales Forecasting**: Daily, weekly, and monthly revenue estimates with confidence bands and product demand forecasts.
  - **AI Smart Inventory**: Sales velocity, stock-out date prediction, dead-stock detection, and approval-gated reorder recommendations.
  - **AI Invoice Scanner**: Gemini Vision extraction for PNG/JPEG/WEBP/PDF purchase bills into an editable verification screen (never auto-saves unverified data).
  - **Customer Intelligence & Daily Business Report**: VIPs, inactive buyers, pending payment risks, and daily executive alerts.

---

## 2. Approach & Architecture

1. **Dual-Mode Persistence (Open Local Workspace + Supabase PostgreSQL RLS)**:
   - Runs immediately out of the box in **Open Access Mode** backed by a persistent local store (`src/lib/local-db/store.ts` + `src/lib/local-db/client.ts`) with parity across all 27 tables, nested relation hydration, and transactional RPCs — no login barrier required.
   - When Supabase credentials (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`) are configured, switches seamlessly to Supabase Auth + PostgreSQL **Row Level Security (RLS)** (`is_business_member(business_id)`).
2. **Integer-Paise Financial Engine (`src/lib/money.ts`)**: All monetary amounts are stored as integer paise (`₹1 = 100 paise`) and computed with integer arithmetic and basis-point GST (`0%–28%`) to prevent IEEE-754 floating-point drift.
3. **Atomic Transactional RPCs (`supabase/migrations/002_rls_and_rpcs.sql` & `src/lib/local-db/client.ts`)**: Billing + stock deduction, partial payment collection, hotel booking conflict checks, and supplier settlements execute atomically with negative-stock and overlap prevention.
4. **Zero-Hallucination Grounded AI (`src/lib/ai/gemini.ts`)**: Server-side `@google/genai` calls receive a strictly scoped snapshot of the active business only, enforce Zod schemas on parsed JSON outputs, support model fallback across `gemini-3.5-flash-lite` / `gemini-3.1-flash-lite` / `gemini-3.5-flash`, and track token usage in `ai_usage_logs`.

---

## 3. Technology Stack

| Layer | Technology |
| :--- | :--- |
| **Frontend** | Next.js 16 (App Router), React 19, TypeScript (`strict`, `noUnusedLocals`, `noUnusedParameters`), Tailwind CSS v4, Lucide React, Recharts |
| **Backend & Validation** | Next.js Route Handlers (24 API endpoints), Server Components, Zod v4 |
| **Database & Persistence** | Supabase PostgreSQL (27 normalized tables + RLS + RPCs) & Persistent Local Workspace Store |
| **AI & Vision** | Google Gemini API (`@google/genai`, `gemini-3.5-flash-lite`), Web Speech API (Voice Assistant) |
| **Testing & CI** | Vitest (32 tests across 6 suites), ESLint (`--max-warnings 0`), GitHub Actions ([verify.yml](.github/workflows/verify.yml)) |
| **Deployment Ready** | Vercel configuration ([vercel.json](vercel.json), region `bom1`), Supabase Cloud migrations |

---

## 4. Security, Verification & Engineering Evidence

See [SPEC.md](SPEC.md), [SECURITY.md](SECURITY.md), [VERIFICATION.md](VERIFICATION.md), [AUDIT.md](AUDIT.md), and [docs/TESTING.md](docs/TESTING.md).

| Pillar | Implementation | Verification |
| --- | --- | --- |
| **Financial Precision** | Integer-paise & basis-point GST engine ([money.ts](src/lib/money.ts)) | [money-and-billing.test.ts](tests/money-and-billing.test.ts), [invariants.test.ts](tests/invariants.test.ts) |
| **Transactional Integrity** | Atomic billing, payment, hotel booking, and supplier RPCs | [local-open-workspace.test.ts](tests/local-open-workspace.test.ts), [inventory-and-hotel.test.ts](tests/inventory-and-hotel.test.ts) |
| **Security & Headers** | Same-origin CSRF, magic-byte validation, CSV escaping, rate limits, CSP/HSTS | [security-and-isolation.test.ts](tests/security-and-isolation.test.ts), [api-contracts.test.ts](tests/api-contracts.test.ts) |
| **Grounded AI & Vision** | Scoped business snapshot, Zod output parsing, `404`/`503` model fallback | `POST /api/ai/status`, `POST /api/ai/copilot`, [security-and-isolation.test.ts](tests/security-and-isolation.test.ts) |
| **Accessibility** | `:focus-visible` outlines, skip link, modal focus restoration | [globals.css](src/app/globals.css), [modal.tsx](src/components/ui/modal.tsx), [app-shell.tsx](src/components/layout/app-shell.tsx) |

### Automated Verification Pipeline

```bash
pnpm run verify     # Runs typecheck, lint (--max-warnings 0), 32 Vitest tests, and 45-route build
pnpm run benchmark  # Benchmarks core financial, health-score, and booking engines
```

---

## 5. Quick Start

```bash
pnpm install
cp .env.example .env.local
# Add GEMINI_API_KEY in .env.local (optional: add Supabase URL/Keys for cloud PostgreSQL)
pnpm dev
```

Open `http://localhost:3000` to enter the BizOS AI workspace immediately.

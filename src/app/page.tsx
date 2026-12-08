import Link from 'next/link';
import {
  TrendingUp,
  Sparkles,
  ShieldCheck,
  Hotel,
  Coffee,
  ShoppingBag,
  Truck,
  ArrowRight,
  CheckCircle2,
} from 'lucide-react';
import { getServerEnvStatus } from '@/lib/env';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export default async function HomePage() {
  const env = getServerEnvStatus();
  let isAuthenticated = false;

  if (env.supabaseConfigured) {
    const supabase = await createSupabaseServerClient();
    if (supabase) {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      isAuthenticated = Boolean(user);
    }
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900">
      <header className="border-b border-slate-200/80 bg-white/90 backdrop-blur sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shadow-xs">
              <TrendingUp className="h-5 w-5" />
            </div>
            <span className="text-lg font-bold tracking-tight">BizOS</span>
            <span className="rounded-md bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700">
              AI
            </span>
          </div>

          <div className="flex items-center gap-3">
            {isAuthenticated ? (
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
              >
                Open Dashboard
                <ArrowRight className="h-4 w-4" />
              </Link>
            ) : (
              <>
                <Link
                  href="/login"
                  className="rounded-xl px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100"
                >
                  Sign In
                </Link>
                <Link
                  href="/signup"
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
                >
                  Start Free
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-14 sm:py-20 space-y-20">
        <section className="text-center max-w-3xl mx-auto space-y-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3.5 py-1 text-xs font-semibold text-emerald-800">
            <Sparkles className="h-3.5 w-3.5" />
            Built for Indian MSMEs · GST Ready · Integer-Paise Precision
          </div>
          <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight text-slate-900 leading-tight">
            Manage Smarter. Grow Faster.{' '}
            <span className="text-emerald-600">Powered by AI.</span>
          </h1>
          <p className="text-lg text-slate-600 leading-relaxed">
            BizOS AI is the unified business operating system for Indian retail
            shops, hotels, cafés, restaurants, and wholesale suppliers — combining
            atomic GST billing, real-time stock control, and Gemini-powered
            decision intelligence.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Link
              href={isAuthenticated ? '/dashboard' : '/signup'}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-6 py-3 text-base font-semibold text-white shadow-sm hover:bg-emerald-700"
            >
              {isAuthenticated ? 'Go to Dashboard' : 'Launch Your Business OS'}
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/login"
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-6 py-3 text-base font-semibold text-slate-700 hover:bg-slate-50"
            >
              Existing Account Login
            </Link>
          </div>

          {!env.supabaseConfigured && (
            <div className="mt-6 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-left text-sm text-amber-900">
              <p className="font-semibold">Environment Setup Notice</p>
              <p className="mt-1 text-xs text-amber-800">
                Supabase environment variables (
                <code className="font-mono">NEXT_PUBLIC_SUPABASE_URL</code>,{' '}
                <code className="font-mono">NEXT_PUBLIC_SUPABASE_ANON_KEY</code>)
                are not yet configured. Add them to{' '}
                <code className="font-mono">.env.local</code> and apply the SQL
                migrations in <code className="font-mono">supabase/migrations/</code>.
              </p>
            </div>
          )}
        </section>

        <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
          {[
            {
              icon: ShoppingBag,
              title: 'Retail Shops',
              desc: 'Fast POS billing, SKU margins, dead stock alerts, and customer credit ledgers.',
            },
            {
              icon: Hotel,
              title: 'Hotels & Stays',
              desc: 'Room calendar, conflict-free reservations, housekeeping, and AI occupancy forecasts.',
            },
            {
              icon: Coffee,
              title: 'Cafés & Kitchens',
              desc: 'Table floorplan, live Kitchen Display System (KDS), recipe BOM, and dish margins.',
            },
            {
              icon: Truck,
              title: 'Suppliers & Payables',
              desc: 'AI invoice scanner, due-date tracking, part payments, and overdue prioritization.',
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="rounded-2xl border border-slate-200 bg-white p-6 space-y-3 shadow-xs"
              >
                <div className="h-10 w-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                  <Icon className="h-5 w-5" />
                </div>
                <h2 className="text-base font-bold text-slate-900">{item.title}</h2>
                <p className="text-sm text-slate-600 leading-relaxed">{item.desc}</p>
              </div>
            );
          })}
        </section>

        <section className="rounded-3xl bg-slate-900 text-white p-8 sm:p-12 grid md:grid-cols-2 gap-8 items-center">
          <div className="space-y-4">
            <div className="inline-flex items-center gap-2 rounded-full bg-emerald-500/20 px-3 py-1 text-xs font-semibold text-emerald-300">
              <ShieldCheck className="h-3.5 w-3.5" />
              Enterprise-Grade Multi-Tenant Security
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold">
              BizOS Intelligence + Atomic Accounting
            </h2>
            <p className="text-slate-300 text-sm leading-relaxed">
              Ask your AI Business Copilot about profits, top SKUs, or overdue
              credit in plain English or voice. Every number is computed in
              integer paise from your RLS-isolated PostgreSQL database — never
              guessed.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
            {[
              'AI Copilot & Voice Assistant',
              'Gemini Vision Invoice Scanner',
              'Deterministic Health Score (0-100)',
              'Transactional Stock & GST Billing',
              'Daily P&L & Cashflow Reports',
              'Validated JSON Backup & Demo Mode',
            ].map((feature) => (
              <div
                key={feature}
                className="flex items-center gap-2 rounded-xl bg-slate-800/80 px-3.5 py-2.5 text-slate-100"
              >
                <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                <span>{feature}</span>
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}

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
  Cpu,
  IndianRupee,
  Zap,
  Layers,
} from 'lucide-react';
import { getServerEnvStatus } from '@/lib/env';

export default function HomePage() {
  const env = getServerEnvStatus();

  return (
    <div className="min-h-screen text-slate-900">
      <header className="sticky top-0 z-30 border-b border-slate-200/75 bizos-glass">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-emerald-500 to-emerald-700 text-white flex items-center justify-center shadow-[0_4px_14px_rgba(5,150,105,0.3)]">
              <TrendingUp className="h-5 w-5" />
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-lg font-bold tracking-tight text-slate-950">BizOS</span>
              <span className="rounded-md bg-emerald-50 border border-emerald-200/70 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700">
                AI
              </span>
            </div>
          </div>

          <div className="hidden md:flex items-center gap-2 rounded-full border border-emerald-200/80 bg-emerald-50/70 px-3 py-1 text-xs font-medium text-emerald-900">
            <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
            <span>
              Backend Live · {env.geminiConfigured ? `Gemini (${env.geminiModel})` : 'Deterministic Analytics Ready'}
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <Link
              href="/intelligence"
              className="hidden sm:inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100/80 transition-colors"
            >
              <Sparkles className="h-4 w-4 text-emerald-600" />
              AI Hub
            </Link>
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-b from-emerald-500 to-emerald-600 px-4 py-2 text-sm font-semibold text-white shadow-[0_2px_8px_rgba(5,150,105,0.3)] hover:from-emerald-600 hover:to-emerald-700 transition-all"
            >
              Open Workspace
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-12 sm:py-18 space-y-16">
        {/* Executive Hero */}
        <section className="grid lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-white/90 px-3.5 py-1.5 text-xs font-semibold text-emerald-800 shadow-2xs">
              <Sparkles className="h-3.5 w-3.5 text-emerald-600" />
              Open Access · Instant Workspace · Integer-Paise GST Engine
            </div>

            <h1 className="text-4xl sm:text-5xl lg:text-[3.35rem] font-extrabold tracking-tight text-slate-950 leading-[1.08]">
              Manage Smarter.
              <br />
              Grow Faster.{' '}
              <span className="bg-gradient-to-r from-emerald-600 via-teal-600 to-sky-600 bg-clip-text text-transparent">
                Powered by AI.
              </span>
            </h1>

            <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-2xl">
              BizOS AI unifies atomic GST billing, real-time inventory ledgers,
              hospitality &amp; café operations, supplier payables, and grounded
              Google Gemini decision intelligence — ready to use openly with zero login barriers.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-b from-emerald-500 to-emerald-600 px-6 py-3.5 text-sm sm:text-base font-semibold text-white shadow-[0_6px_20px_rgba(5,150,105,0.28)] hover:from-emerald-600 hover:to-emerald-700 transition-all"
              >
                Enter Live Dashboard
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/intelligence"
                className="inline-flex items-center gap-2 rounded-xl bg-[#0B1220] px-5 py-3.5 text-sm sm:text-base font-semibold text-white shadow-sm hover:bg-slate-800 transition-colors"
              >
                <Sparkles className="h-4 w-4 text-emerald-400" />
                Launch AI Copilot
              </Link>
              <Link
                href="/onboarding"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-3.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
              >
                New Business Setup
              </Link>
            </div>

            <div className="grid grid-cols-3 gap-4 pt-4 border-t border-slate-200/80 max-w-lg">
              <div>
                <p className="text-xl font-extrabold text-slate-950 tabular-nums">45</p>
                <p className="text-xs text-slate-500">Full-Stack Routes</p>
              </div>
              <div>
                <p className="text-xl font-extrabold text-emerald-600 tabular-nums">1 Paise</p>
                <p className="text-xs text-slate-500">Zero Float Drift</p>
              </div>
              <div>
                <p className="text-xl font-extrabold text-slate-950 tabular-nums">5 Pillars</p>
                <p className="text-xs text-slate-500">Health &amp; Forecasting</p>
              </div>
            </div>
          </div>

          {/* Classy Live System Preview Panel */}
          <div className="lg:col-span-5">
            <div className="rounded-3xl bg-[#0B1220] text-white p-6 sm:p-7 shadow-[0_24px_60px_-15px_rgba(11,18,32,0.4)] border border-slate-800 bizos-grid-dark space-y-5">
              <div className="flex items-center justify-between border-b border-white/10 pb-4">
                <div className="flex items-center gap-2.5">
                  <div className="h-8 w-8 rounded-lg bg-emerald-500/20 border border-emerald-400/30 flex items-center justify-center text-emerald-300">
                    <Cpu className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-white">BizOS Runtime Telemetry</p>
                    <p className="text-[11px] text-slate-400">Live Backend &amp; AI Readiness</p>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 border border-emerald-400/30 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  Active
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-2xl bg-white/[0.05] border border-white/10 p-3.5">
                  <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                    <IndianRupee className="h-3.5 w-3.5 text-emerald-400" />
                    Financial Engine
                  </div>
                  <p className="text-sm font-bold text-white mt-1">Integer Paise</p>
                  <p className="text-[11px] text-emerald-300 mt-0.5">Basis-point GST</p>
                </div>
                <div className="rounded-2xl bg-white/[0.05] border border-white/10 p-3.5">
                  <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                    <Zap className="h-3.5 w-3.5 text-amber-400" />
                    Gemini Copilot
                  </div>
                  <p className="text-sm font-bold text-white mt-1 truncate">{env.geminiModel}</p>
                  <p className="text-[11px] text-emerald-300 mt-0.5">
                    {env.geminiConfigured ? 'Key Connected' : 'Setup Needed'}
                  </p>
                </div>
              </div>

              <div className="rounded-2xl bg-gradient-to-r from-emerald-500/15 to-sky-500/10 border border-emerald-400/20 p-4 space-y-2">
                <p className="text-xs font-semibold text-emerald-200 flex items-center gap-1.5">
                  <Layers className="h-3.5 w-3.5" />
                  Immediate Open Workspace
                </p>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Pre-loaded with realistic Indian MSME operations — billing, stock
                  velocity, receivables, hotel rooms, café KDS, and Gemini Vision OCR.
                </p>
              </div>

              <div className="flex items-center justify-between pt-1 text-xs">
                <span className="text-slate-400">
                  Storage: {env.supabaseConfigured ? 'Supabase Cloud' : 'Open Local Store'}
                </span>
                <Link
                  href="/billing"
                  className="font-semibold text-emerald-300 hover:text-emerald-200 inline-flex items-center gap-1"
                >
                  Open POS Billing <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* 4 Industry Verticals */}
        <section className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-emerald-700">
                Modular Vertical Architecture
              </p>
              <h2 className="text-2xl font-bold tracking-tight text-slate-950 mt-1">
                Built for Four High-Volume MSME Sectors
              </h2>
            </div>
            <Link
              href="/settings#modules"
              className="text-xs font-semibold text-emerald-700 hover:underline inline-flex items-center gap-1"
            >
              Configure Modules <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
            {[
              {
                href: '/modules/retail',
                icon: ShoppingBag,
                accent: 'bg-emerald-50 text-emerald-700 border-emerald-200/70',
                title: 'Retail Shops',
                desc: 'Fast POS billing, SKU profitability, dead stock capital alerts, and credit aging.',
              },
              {
                href: '/modules/hotel',
                icon: Hotel,
                accent: 'bg-sky-50 text-sky-700 border-sky-200/70',
                title: 'Hotels & Stays',
                desc: 'Room status board, conflict-free stays, housekeeping, and AI occupancy forecasts.',
              },
              {
                href: '/modules/cafe',
                icon: Coffee,
                accent: 'bg-amber-50 text-amber-700 border-amber-200/70',
                title: 'Cafés & Kitchens',
                desc: 'Table floorplan, live Kitchen Display System (KDS), recipe BOM, and dish margins.',
              },
              {
                href: '/modules/supplier',
                icon: Truck,
                accent: 'bg-indigo-50 text-indigo-700 border-indigo-200/70',
                title: 'Suppliers & Payables',
                desc: 'AI invoice scanner, due-date priority, part settlements, and overdue tracking.',
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.title}
                  href={item.href}
                  className="group rounded-2xl border border-slate-200/85 bg-white p-6 space-y-3.5 shadow-[0_1px_2px_rgba(11,18,32,0.04),0_8px_20px_-8px_rgba(11,18,32,0.07)] hover:-translate-y-0.5 hover:border-emerald-300 hover:shadow-md transition-all duration-200"
                >
                  <div className={`h-11 w-11 rounded-xl border flex items-center justify-center ${item.accent}`}>
                    <Icon className="h-5 w-5" />
                  </div>
                  <div className="flex items-center justify-between">
                    <h3 className="text-base font-bold text-slate-950">{item.title}</h3>
                    <ArrowRight className="h-4 w-4 text-slate-300 group-hover:text-emerald-600 group-hover:translate-x-0.5 transition-all" />
                  </div>
                  <p className="text-sm text-slate-600 leading-relaxed">{item.desc}</p>
                </Link>
              );
            })}
          </div>
        </section>

        {/* Architecture & Security */}
        <section className="rounded-3xl bg-[#0B1220] text-white p-8 sm:p-12 grid md:grid-cols-2 gap-8 items-center border border-slate-800 bizos-grid-dark shadow-xl">
          <div className="space-y-4">
            <div className="inline-flex items-center gap-2 rounded-full bg-emerald-500/20 border border-emerald-400/30 px-3 py-1 text-xs font-semibold text-emerald-300">
              <ShieldCheck className="h-3.5 w-3.5" />
              Enterprise-Grade Architecture &amp; Grounded AI
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
              BizOS Intelligence + Atomic Accounting
            </h2>
            <p className="text-slate-300 text-sm leading-relaxed">
              Ask your AI Business Copilot about net profit, fast-moving SKUs, or
              pending credit in plain English or voice. Every rupee figure is
              computed deterministically in integer paise — never hallucinated.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
            {[
              'AI Copilot & Voice Assistant',
              'Gemini Vision Invoice Scanner',
              'Deterministic Health Score (0-100)',
              'Atomic Stock & GST Billing',
              'Daily P&L & Cashflow Reports',
              'Zod-Validated JSON Backup',
            ].map((feature) => (
              <div
                key={feature}
                className="flex items-center gap-2.5 rounded-xl bg-white/[0.06] border border-white/10 px-3.5 py-2.5 text-slate-100"
              >
                <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                <span className="text-xs sm:text-sm font-medium">{feature}</span>
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}

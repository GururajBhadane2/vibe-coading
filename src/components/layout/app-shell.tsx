'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  LayoutDashboard,
  ReceiptText,
  Package,
  Users,
  Wallet,
  BarChart3,
  Sparkles,
  ShoppingBag,
  Hotel,
  Coffee,
  Truck,
  Settings,
  Bell,
  ChevronDown,
  ArrowRight,
  LogOut,
  Menu,
  X,
  TrendingUp,
  Store,
  Plus,
} from 'lucide-react';
import type { Business, ModuleKey } from '@/types/database';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';

interface AppShellProps {
  children: React.ReactNode;
  business: Business;
  businesses: Business[];
  enabledModules: ModuleKey[];
  userEmail: string;
  alertCount?: number;
  openMode?: boolean;
}

const CORE_NAV = [
  { href: '/dashboard', label: 'Overview', icon: LayoutDashboard },
  { href: '/billing', label: 'Billing', icon: ReceiptText },
  { href: '/products', label: 'Products & Stock', icon: Package },
  { href: '/customers', label: 'Customers', icon: Users },
  { href: '/expenses', label: 'Expenses', icon: Wallet },
  { href: '/reports', label: 'Reports', icon: BarChart3 },
];

const MODULE_NAV: Array<{
  key: ModuleKey;
  href: string;
  label: string;
  icon: React.ElementType;
}> = [
  { key: 'retail', href: '/modules/retail', label: 'Retail', icon: ShoppingBag },
  { key: 'hotel', href: '/modules/hotel', label: 'Hotel', icon: Hotel },
  { key: 'cafe', href: '/modules/cafe', label: 'Café / Restaurant', icon: Coffee },
  { key: 'supplier', href: '/modules/supplier', label: 'Supplier', icon: Truck },
];

export function AppShell({
  children,
  business,
  businesses,
  enabledModules,
  userEmail,
  alertCount = 0,
  openMode = false,
}: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [switching, setSwitching] = React.useState(false);

  const visibleModules = MODULE_NAV.filter((m) =>
    enabledModules.includes(m.key)
  );
  const intelligenceEnabled = enabledModules.includes('intelligence');

  async function handleSwitchBusiness(nextId: string) {
    if (nextId === business.id) return;
    setSwitching(true);
    try {
      await fetch('/api/business/switch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ businessId: nextId }),
      });
      router.refresh();
    } finally {
      setSwitching(false);
    }
  }

  async function handleSignOut() {
    await fetch('/api/auth/signout', { method: 'POST' });
    router.push('/login');
    router.refresh();
  }

  const initial = (business.owner_name || userEmail || 'B')
    .trim()
    .charAt(0)
    .toUpperCase();

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-[#0B1220] text-slate-200 border-r border-slate-800/80 px-3.5 py-5 bizos-grid-dark overflow-y-auto">
      <div className="space-y-6">
        <Link href="/dashboard" className="flex items-center justify-between px-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-400 to-emerald-600 text-white shadow-[0_4px_14px_rgba(16,185,129,0.4)]">
              <TrendingUp className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="text-lg font-bold tracking-tight text-white">
                  BizOS
                </span>
                <span className="rounded-md bg-emerald-500/20 border border-emerald-400/30 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300">
                  AI
                </span>
              </div>
              <p className="text-[10px] text-slate-400 tracking-wide uppercase">
                Executive OS
              </p>
            </div>
          </div>
        </Link>

        <nav className="space-y-1">
          <p className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-widest text-slate-500">
            Operations
          </p>
          {CORE_NAV.map((item) => {
            const Icon = item.icon;
            const active =
              pathname === item.href ||
              (item.href !== '/dashboard' && pathname.startsWith(item.href));
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? 'page' : undefined}
                onClick={() => setMobileOpen(false)}
                className={cn(
                  'flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-150',
                  active
                    ? 'bg-gradient-to-r from-emerald-500 to-emerald-600 text-white shadow-[0_4px_14px_rgba(16,185,129,0.3)]'
                    : 'text-slate-300 hover:bg-white/6 hover:text-white'
                )}
              >
                <Icon className={cn('h-4 w-4 shrink-0', active ? 'text-white' : 'text-slate-400')} />
                <span>{item.label}</span>
              </Link>
            );
          })}

          {intelligenceEnabled && (
            <Link
              href="/intelligence"
              onClick={() => setMobileOpen(false)}
              className={cn(
                'mt-2 flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-semibold transition-all border',
                pathname.startsWith('/intelligence')
                  ? 'bg-gradient-to-r from-emerald-500/25 to-teal-500/20 border-emerald-400/50 text-white shadow-[0_0_20px_rgba(16,185,129,0.2)]'
                  : 'bg-white/[0.04] border-white/10 text-emerald-200 hover:bg-emerald-500/15 hover:border-emerald-400/35'
              )}
            >
              <span className="flex items-center gap-3">
                <Sparkles className="h-4 w-4 shrink-0 text-emerald-400" />
                <span>BizOS Intelligence</span>
              </span>
              <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide text-emerald-300 bg-emerald-500/20 px-1.5 py-0.5 rounded-md">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                AI
              </span>
            </Link>
          )}
        </nav>

        <div className="space-y-1">
          <p className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-widest text-slate-500">
            Industry Modules
          </p>
          {visibleModules.length === 0 ? (
            <p className="px-3 py-1 text-xs text-slate-500">
              No industry modules active
            </p>
          ) : (
            visibleModules.map((mod) => {
              const Icon = mod.icon;
              const active = pathname.startsWith(mod.href);
              return (
                <Link
                  key={mod.key}
                  href={mod.href}
                  onClick={() => setMobileOpen(false)}
                  className={cn(
                    'flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-all',
                    active
                      ? 'bg-white/12 text-white border border-white/15'
                      : 'text-slate-300 hover:bg-white/6 hover:text-white'
                  )}
                >
                  <Icon className={cn('h-4 w-4 shrink-0', active ? 'text-emerald-400' : 'text-slate-400')} />
                  <span>{mod.label}</span>
                </Link>
              );
            })
          )}
        </div>

        <div className="pt-3 border-t border-white/10">
          <Link
            href="/settings"
            onClick={() => setMobileOpen(false)}
            className={cn(
              'flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all',
              pathname.startsWith('/settings')
                ? 'bg-white/12 text-white'
                : 'text-slate-300 hover:bg-white/6 hover:text-white'
            )}
          >
            <Settings className="h-4 w-4 shrink-0 text-slate-400" />
            <span>Settings & Backup</span>
          </Link>
        </div>
      </div>

      <Link
        href="/settings#modules"
        onClick={() => setMobileOpen(false)}
        className="mt-6 block rounded-2xl border border-emerald-400/20 bg-gradient-to-br from-emerald-500/15 via-slate-900/80 to-teal-500/10 p-3.5 hover:border-emerald-400/40 transition-all"
      >
        <p className="text-xs font-semibold text-white">Customize Modules</p>
        <div className="mt-1 flex items-center justify-between text-xs text-emerald-300 font-medium">
          <span>Enable verticals in Settings</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </div>
      </Link>
    </div>
  );

  return (
    <div className="min-h-screen flex">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-xl focus:bg-[#0B1220] focus:px-4 focus:py-2 focus:text-xs focus:font-semibold focus:text-white"
      >
        Skip to main content
      </a>
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-10 w-64 max-w-[82vw] h-full">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="absolute right-3 top-4 rounded-lg p-1.5 text-slate-300 hover:bg-white/10"
              aria-label="Close navigation"
            >
              <X className="h-4 w-4" />
            </button>
            {sidebarContent}
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="no-print sticky top-0 z-30 h-16 bizos-glass border-b border-slate-200/75 px-4 sm:px-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden rounded-xl border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-50"
              aria-label="Open navigation"
            >
              <Menu className="h-4 w-4" />
            </button>

            <div className="relative flex items-center gap-2 rounded-xl border border-slate-200/90 bg-white px-3 py-1.5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
              <Store className="h-4 w-4 text-emerald-600 shrink-0" />
              <select
                aria-label="Active business"
                value={business.id}
                disabled={switching}
                onChange={(e) => handleSwitchBusiness(e.target.value)}
                className="bg-transparent text-sm font-semibold text-slate-800 focus:outline-none pr-4 cursor-pointer"
              >
                {businesses.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
              <ChevronDown className="h-3.5 w-3.5 text-slate-400 pointer-events-none -ml-4" />
            </div>

            {openMode && (
              <Badge variant="emerald" className="hidden md:inline-flex">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                Open Access
              </Badge>
            )}

            {business.is_demo && (
              <Badge variant="indigo" className="hidden xl:inline-flex">
                Sample Demo Mode
              </Badge>
            )}
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/intelligence"
              className="hidden md:inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50/80 px-3 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100/80 transition-colors"
            >
              <Sparkles className="h-3.5 w-3.5 text-emerald-600" />
              Gemini AI Live
            </Link>

            <Link
              href="/onboarding"
              className="hidden sm:inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 shadow-2xs"
            >
              <Plus className="h-3.5 w-3.5" />
              New Business
            </Link>

            <Link
              href="/products"
              className="relative rounded-xl border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-50 shadow-2xs"
              aria-label="Alerts"
            >
              <Bell className="h-4 w-4" />
              {alertCount > 0 && (
                <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white">
                  {alertCount}
                </span>
              )}
            </Link>

            <div className="flex items-center gap-2 pl-1">
              <div
                className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-slate-800 to-[#0B1220] text-xs font-bold text-white shadow-xs"
                title={userEmail}
              >
                {initial}
              </div>
              {!openMode && (
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="rounded-xl border border-slate-200 bg-white p-2 text-slate-600 hover:bg-rose-50 hover:text-rose-600 transition-colors"
                  title="Sign out"
                  aria-label="Sign out"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>
        </header>

        <main id="main-content" className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}

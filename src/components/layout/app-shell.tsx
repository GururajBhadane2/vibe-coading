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
    <div className="flex h-full flex-col justify-between bg-white border-r border-slate-200/80 px-3 py-4">
      <div className="space-y-6">
        <Link href="/dashboard" className="flex items-center gap-2.5 px-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-xs">
            <TrendingUp className="h-5 w-5" />
          </div>
          <div>
            <span className="text-lg font-bold tracking-tight text-slate-900">
              BizOS
            </span>
            <span className="ml-1 rounded-md bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700">
              AI
            </span>
          </div>
        </Link>

        <nav className="space-y-1">
          {CORE_NAV.map((item) => {
            const Icon = item.icon;
            const active =
              pathname === item.href ||
              (item.href !== '/dashboard' && pathname.startsWith(item.href));
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={cn(
                  'flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors',
                  active
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                )}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}

          {intelligenceEnabled && (
            <Link
              href="/intelligence"
              onClick={() => setMobileOpen(false)}
              className={cn(
                'flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium transition-colors',
                pathname.startsWith('/intelligence')
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'text-slate-700 bg-emerald-50/70 hover:bg-emerald-100/70'
              )}
            >
              <span className="flex items-center gap-3">
                <Sparkles className="h-4 w-4 shrink-0 text-emerald-600" />
                <span>BizOS Intelligence</span>
              </span>
              <span className="text-[10px] font-bold uppercase tracking-wide text-emerald-700 bg-white/80 px-1.5 py-0.5 rounded">
                AI
              </span>
            </Link>
          )}
        </nav>

        <div className="space-y-1.5">
          <p className="px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Modules
          </p>
          {visibleModules.length === 0 ? (
            <p className="px-3 py-1 text-xs text-slate-400">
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
                    'flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-colors',
                    active
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  )}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{mod.label}</span>
                </Link>
              );
            })
          )}
        </div>

        <div className="pt-2 border-t border-slate-100">
          <Link
            href="/settings"
            onClick={() => setMobileOpen(false)}
            className={cn(
              'flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors',
              pathname.startsWith('/settings')
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            )}
          >
            <Settings className="h-4 w-4 shrink-0" />
            <span>Settings</span>
          </Link>
        </div>
      </div>

      <Link
        href="/settings#modules"
        onClick={() => setMobileOpen(false)}
        className="mt-6 block rounded-2xl border border-emerald-100 bg-emerald-50/80 p-3.5 hover:bg-emerald-100/70 transition-colors"
      >
        <p className="text-xs font-semibold text-slate-900">Need more features?</p>
        <div className="mt-1 flex items-center justify-between text-xs text-emerald-700 font-medium">
          <span>Enable modules in Settings</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </div>
      </Link>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-10 w-64 max-w-[80vw] h-full">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="absolute right-3 top-4 rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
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
        <header className="no-print sticky top-0 z-30 h-16 bg-white/95 backdrop-blur border-b border-slate-200/80 px-4 sm:px-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden rounded-xl border border-slate-200 p-2 text-slate-600 hover:bg-slate-50"
              aria-label="Open navigation"
            >
              <Menu className="h-4 w-4" />
            </button>

            <div className="relative flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50/60 px-3 py-1.5">
              <Store className="h-4 w-4 text-slate-500 shrink-0" />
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

            {business.is_demo && (
              <Badge variant="indigo" className="hidden sm:inline-flex">
                Sample Demo Mode
              </Badge>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            <Link
              href="/onboarding"
              className="hidden sm:inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Plus className="h-3.5 w-3.5" />
              New Business
            </Link>

            <Link
              href="/products"
              className="relative rounded-xl border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-50"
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
                className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-900 text-xs font-bold text-white"
                title={userEmail}
              >
                {initial}
              </div>
              <button
                type="button"
                onClick={handleSignOut}
                className="rounded-xl border border-slate-200 bg-white p-2 text-slate-600 hover:bg-rose-50 hover:text-rose-600 transition-colors"
                title="Sign out"
                aria-label="Sign out"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}

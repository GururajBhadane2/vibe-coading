'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import {
  TrendingUp,
  ShoppingBag,
  Hotel,
  Coffee,
  Truck,
  Sparkles,
  Check,
  ArrowLeft,
  ArrowRight,
  Building2,
} from 'lucide-react';
import type { BusinessType, ModuleKey } from '@/types/database';
import { Button } from '@/components/ui/button';
import { Input, Label, Select } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import { cn } from '@/lib/utils';

const INDIAN_STATES = [
  'Maharashtra',
  'Karnataka',
  'Delhi',
  'Tamil Nadu',
  'Gujarat',
  'Telangana',
  'Rajasthan',
  'Uttar Pradesh',
  'West Bengal',
  'Kerala',
  'Punjab',
  'Haryana',
  'Madhya Pradesh',
  'Other',
];

const BUSINESS_TYPES: Array<{
  key: BusinessType;
  label: string;
  desc: string;
  icon: React.ElementType;
}> = [
  {
    key: 'retail',
    label: 'Retail Shop',
    desc: 'Kirana, supermarket, electronics, apparel, pharmacy, or general store.',
    icon: ShoppingBag,
  },
  {
    key: 'hotel',
    label: 'Hotel / Lodge',
    desc: 'Boutique hotels, homestays, resorts, and guest houses.',
    icon: Hotel,
  },
  {
    key: 'cafe',
    label: 'Café / Restaurant',
    desc: 'Cafés, quick-service restaurants, cloud kitchens, and bakeries.',
    icon: Coffee,
  },
  {
    key: 'supplier',
    label: 'Supplier / Wholesale',
    desc: 'Distributors, wholesalers, B2B suppliers, and purchase-heavy businesses.',
    icon: Truck,
  },
];

const AVAILABLE_MODULES: Array<{
  key: ModuleKey;
  label: string;
  desc: string;
}> = [
  { key: 'retail', label: 'Retail Operations', desc: 'Unsold inventory, credit aging & product margins' },
  { key: 'hotel', label: 'Hotel Operations', desc: 'Room inventory, bookings, housekeeping & occupancy AI' },
  { key: 'cafe', label: 'Café / Kitchen', desc: 'Tables, KDS orders, recipes & dish profitability' },
  { key: 'supplier', label: 'Supplier Payables', desc: 'Purchase bills, due dates & part payments' },
  { key: 'intelligence', label: 'BizOS Intelligence (AI)', desc: 'Copilot, forecasts, smart stock & invoice scanner' },
];

export default function OnboardingPage() {
  const router = useRouter();
  const [step, setStep] = React.useState(1);
  const [name, setName] = React.useState('');
  const [businessType, setBusinessType] = React.useState<BusinessType>('retail');
  const [ownerName, setOwnerName] = React.useState('');
  const [email, setEmail] = React.useState('');
  const [phone, setPhone] = React.useState('');
  const [address, setAddress] = React.useState('');
  const [state, setState] = React.useState('Maharashtra');
  const [gstin, setGstin] = React.useState('');
  const [currency, setCurrency] = React.useState('INR');
  const [modules, setModules] = React.useState<ModuleKey[]>(['retail', 'intelligence']);
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  function selectType(type: BusinessType) {
    setBusinessType(type);
    setModules([type, 'intelligence']);
  }

  function toggleModule(key: ModuleKey) {
    setModules((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  }

  async function handleFinish() {
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch('/api/onboarding', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          businessType,
          ownerName,
          email,
          phone,
          address,
          state,
          gstin,
          currency,
          modules: modules.length > 0 ? modules : ['intelligence'],
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setError(json.error || 'Failed to create business');
        return;
      }
      router.push('/dashboard');
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unexpected error');
    } finally {
      setSubmitting(false);
    }
  }

  const steps = ['Business Name', 'Business Type', 'Details & GST', 'Choose Modules', 'Launch'];

  return (
    <div className="min-h-screen bg-[#F8FAFC] py-10 px-4">
      <div className="max-w-2xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center">
              <TrendingUp className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-slate-900">BizOS AI Setup</h1>
              <p className="text-xs text-slate-500">Step {step} of 5 — {steps[step - 1]}</p>
            </div>
          </div>
          <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 px-3 py-1 rounded-full">
            {Math.round((step / 5) * 100)}% Complete
          </span>
        </div>

        <div className="grid grid-cols-5 gap-2">
          {steps.map((label, idx) => (
            <div
              key={label}
              className={cn(
                'h-1.5 rounded-full transition-colors',
                idx + 1 <= step ? 'bg-emerald-600' : 'bg-slate-200'
              )}
            />
          ))}
        </div>

        <Card>
          <CardContent className="p-6 sm:p-8 space-y-6">
            {error && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">
                {error}
              </div>
            )}

            {step === 1 && (
              <div className="space-y-4">
                <div className="h-11 w-11 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                  <Building2 className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-xl font-bold text-slate-900">
                    What is your business name?
                  </h2>
                  <p className="text-sm text-slate-500 mt-1">
                    This appears on your invoices, dashboard, and AI daily reports.
                  </p>
                </div>
                <div>
                  <Label htmlFor="biz-name">Business Name</Label>
                  <Input
                    id="biz-name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Shree General Store"
                    autoFocus
                  />
                </div>
              </div>
            )}

            {step === 2 && (
              <div className="space-y-4">
                <div>
                  <h2 className="text-xl font-bold text-slate-900">
                    Select your business type
                  </h2>
                  <p className="text-sm text-slate-500 mt-1">
                    We&apos;ll tailor your default sidebar modules. You can enable additional modules anytime in Settings.
                  </p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {BUSINESS_TYPES.map((t) => {
                    const Icon = t.icon;
                    const selected = businessType === t.key;
                    return (
                      <button
                        key={t.key}
                        type="button"
                        onClick={() => selectType(t.key)}
                        className={cn(
                          'text-left rounded-2xl border p-4 transition-all cursor-pointer',
                          selected
                            ? 'border-emerald-600 bg-emerald-50/70 ring-2 ring-emerald-500/20'
                            : 'border-slate-200 hover:border-slate-300 bg-white'
                        )}
                      >
                        <div className="flex items-center justify-between mb-2">
                          <div className="h-9 w-9 rounded-xl bg-white border border-slate-200 flex items-center justify-center text-emerald-600">
                            <Icon className="h-4 w-4" />
                          </div>
                          {selected && (
                            <span className="h-5 w-5 rounded-full bg-emerald-600 text-white flex items-center justify-center">
                              <Check className="h-3 w-3" />
                            </span>
                          )}
                        </div>
                        <p className="font-semibold text-sm text-slate-900">{t.label}</p>
                        <p className="text-xs text-slate-500 mt-1">{t.desc}</p>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {step === 3 && (
              <div className="space-y-4">
                <div>
                  <h2 className="text-xl font-bold text-slate-900">
                    Business details & GST
                  </h2>
                  <p className="text-sm text-slate-500 mt-1">
                    Used for tax invoicing and owner personalization.
                  </p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="owner">Owner Name *</Label>
                    <Input
                      id="owner"
                      value={ownerName}
                      onChange={(e) => setOwnerName(e.target.value)}
                      placeholder="Rahul Sharma"
                    />
                  </div>
                  <div>
                    <Label htmlFor="phone">Phone Number *</Label>
                    <Input
                      id="phone"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+91 98765 43210"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <Label htmlFor="biz-email">Business Email *</Label>
                    <Input
                      id="biz-email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="contact@shreestore.in"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <Label htmlFor="address">Business Address</Label>
                    <Input
                      id="address"
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      placeholder="Shop 12, MG Road, Pune"
                    />
                  </div>
                  <div>
                    <Label htmlFor="state">State</Label>
                    <Select
                      id="state"
                      value={state}
                      onChange={(e) => setState(e.target.value)}
                    >
                      {INDIAN_STATES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </Select>
                  </div>
                  <div>
                    <Label htmlFor="currency">Currency</Label>
                    <Select
                      id="currency"
                      value={currency}
                      onChange={(e) => setCurrency(e.target.value)}
                    >
                      <option value="INR">INR (₹)</option>
                      <option value="USD">USD ($)</option>
                    </Select>
                  </div>
                  <div className="sm:col-span-2">
                    <Label htmlFor="gstin">GSTIN (Optional)</Label>
                    <Input
                      id="gstin"
                      value={gstin}
                      onChange={(e) => setGstin(e.target.value.toUpperCase())}
                      placeholder="27AAPFU0939F1ZV"
                      maxLength={15}
                    />
                  </div>
                </div>
              </div>
            )}

            {step === 4 && (
              <div className="space-y-4">
                <div>
                  <h2 className="text-xl font-bold text-slate-900">
                    Choose your business modules
                  </h2>
                  <p className="text-sm text-slate-500 mt-1">
                    Core Overview, Billing, Products, Customers, Expenses, and Reports are always included.
                  </p>
                </div>
                <div className="space-y-2.5">
                  {AVAILABLE_MODULES.map((mod) => {
                    const active = modules.includes(mod.key);
                    return (
                      <button
                        key={mod.key}
                        type="button"
                        onClick={() => toggleModule(mod.key)}
                        className={cn(
                          'w-full flex items-center justify-between rounded-xl border p-3.5 text-left transition-colors cursor-pointer',
                          active
                            ? 'border-emerald-600 bg-emerald-50/70'
                            : 'border-slate-200 bg-white hover:bg-slate-50'
                        )}
                      >
                        <div>
                          <p className="text-sm font-semibold text-slate-900">
                            {mod.label}
                          </p>
                          <p className="text-xs text-slate-500">{mod.desc}</p>
                        </div>
                        <div
                          className={cn(
                            'h-5 w-5 rounded-md border flex items-center justify-center',
                            active
                              ? 'bg-emerald-600 border-emerald-600 text-white'
                              : 'border-slate-300 bg-white'
                          )}
                        >
                          {active && <Check className="h-3.5 w-3.5" />}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {step === 5 && (
              <div className="space-y-4 text-center py-4">
                <div className="mx-auto h-14 w-14 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
                  <Sparkles className="h-7 w-7" />
                </div>
                <h2 className="text-2xl font-bold text-slate-900">
                  Ready to launch {name || 'your business'}!
                </h2>
                <p className="text-sm text-slate-600 max-w-md mx-auto">
                  We will provision your multi-tenant workspace, GST invoice
                  numbering, integer-paise ledger, and selected modules.
                </p>
                <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 text-left text-xs space-y-1.5 max-w-md mx-auto">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Business</span>
                    <span className="font-semibold text-slate-900">{name}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Type</span>
                    <span className="font-semibold text-slate-900 uppercase">{businessType}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Owner</span>
                    <span className="font-semibold text-slate-900">{ownerName}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Modules</span>
                    <span className="font-semibold text-emerald-700">
                      {modules.join(', ')}
                    </span>
                  </div>
                </div>
              </div>
            )}

            <div className="flex items-center justify-between pt-4 border-t border-slate-100">
              <Button
                type="button"
                variant="outline"
                onClick={() => setStep((s) => Math.max(1, s - 1))}
                disabled={step === 1 || submitting}
              >
                <ArrowLeft className="h-4 w-4" />
                Back
              </Button>

              {step < 5 ? (
                <Button
                  type="button"
                  onClick={() => {
                    if (step === 1 && name.trim().length < 2) {
                      setError('Please enter a business name (at least 2 characters).');
                      return;
                    }
                    if (
                      step === 3 &&
                      (!ownerName.trim() || !email.trim() || !phone.trim())
                    ) {
                      setError('Please fill in owner name, email, and phone.');
                      return;
                    }
                    setError(null);
                    setStep((s) => s + 1);
                  }}
                >
                  Continue
                  <ArrowRight className="h-4 w-4" />
                </Button>
              ) : (
                <Button
                  type="button"
                  onClick={handleFinish}
                  disabled={submitting}
                >
                  {submitting ? 'Creating Dashboard...' : 'Create Business Dashboard'}
                  <ArrowRight className="h-4 w-4" />
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import {
  Settings,
  Download,
  Upload,
  Sparkles,
  RotateCcw,
  ShieldCheck,
  Database,
} from 'lucide-react';
import type { Business, BusinessSettings, ModuleKey } from '@/types/database';
import type { EnvStatus } from '@/lib/env';
import { Button } from '@/components/ui/button';
import { Input, Label, Select } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/components/ui/toast';

const ALL_MODULES: Array<{ key: ModuleKey; label: string; desc: string }> = [
  { key: 'retail', label: 'Retail Operations', desc: 'Unsold inventory, credit aging & SKU profitability' },
  { key: 'hotel', label: 'Hotel Operations', desc: 'Rooms, reservations, housekeeping & occupancy AI' },
  { key: 'cafe', label: 'Café / Restaurant', desc: 'Tables, Kitchen Display System, recipes & food cost %' },
  { key: 'supplier', label: 'Supplier Payables', desc: 'Purchase bills, due dates & part payments' },
  { key: 'intelligence', label: 'BizOS Intelligence (AI)', desc: 'Copilot, Voice Assistant, Health Score & Scanner' },
];

export function SettingsClient({
  business,
  settings,
  enabledModules,
  envStatus,
}: {
  business: Business;
  settings: BusinessSettings | null;
  enabledModules: ModuleKey[];
  envStatus: EnvStatus;
}) {
  const router = useRouter();
  const { toast } = useToast();

  const [bizName, setBizName] = React.useState(business.name);
  const [phone, setPhone] = React.useState(business.phone);
  const [address, setAddress] = React.useState(business.address);
  const [state, setState] = React.useState(business.state);
  const [gstin, setGstin] = React.useState(business.gstin);

  const [prefix, setPrefix] = React.useState(settings?.invoice_prefix ?? 'INV');
  const [defaultGstBps, setDefaultGstBps] = React.useState(settings?.default_gst_bps ?? 1800);
  const [activeMods, setActiveMods] = React.useState<ModuleKey[]>(enabledModules);
  const [busy, setBusy] = React.useState(false);

  async function toggleModule(key: ModuleKey) {
    const nextEnabled = !activeMods.includes(key);
    const res = await fetch('/api/settings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'toggle_module', moduleKey: key, enabled: nextEnabled }),
    });
    const json = await res.json();
    if (json.ok) {
      setActiveMods((prev) =>
        nextEnabled ? [...prev, key] : prev.filter((m) => m !== key)
      );
      toast({
        title: `${key.toUpperCase()} module ${nextEnabled ? 'enabled' : 'disabled'}`,
        type: 'success',
      });
      router.refresh();
    } else {
      toast({ title: 'Error', description: json.error, type: 'error' });
    }
  }

  async function saveBusiness(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'update_business',
          name: bizName,
          phone,
          address,
          state,
          gstin,
        }),
      });
      const json = await res.json();
      if (json.ok) {
        toast({ title: 'Business profile saved', type: 'success' });
        router.refresh();
      } else {
        toast({ title: 'Error', description: json.error, type: 'error' });
      }
    } finally {
      setBusy(false);
    }
  }

  async function saveBillingSettings(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'update_settings',
          invoicePrefix: prefix,
          gstEnabled: true,
          defaultGstBps,
          lowStockDefaultMin: settings?.low_stock_default_min ?? 5,
          dailyAiLimit: settings?.daily_ai_limit ?? 100,
        }),
      });
      const json = await res.json();
      if (json.ok) {
        toast({ title: 'Billing settings updated', type: 'success' });
        router.refresh();
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleJsonImport(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const res = await fetch('/api/backup/import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(parsed),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        toast({ title: 'Import validation failed', description: json.error, type: 'error' });
        return;
      }
      toast({
        title: `Imported ${json.data.importedRecords} validated records`,
        type: 'success',
      });
      router.refresh();
    } catch (err) {
      toast({
        title: 'Invalid JSON backup file',
        description: err instanceof Error ? err.message : 'Check file format',
        type: 'error',
      });
    } finally {
      setBusy(false);
      e.target.value = '';
    }
  }

  async function handleDemoAction(action: 'seed' | 'reset') {
    const msg =
      action === 'seed'
        ? 'Load clearly-labelled Sample Demo Data into this business?'
        : 'RESET WARNING: This will permanently delete operational records (products, invoices, expenses, customers) in this business. Continue?';
    if (!confirm(msg)) return;

    setBusy(true);
    try {
      const res = await fetch('/api/demo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, confirm: true }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        toast({ title: 'Action failed', description: json.error, type: 'error' });
        return;
      }
      toast({
        title: action === 'seed' ? 'Sample Demo Data loaded' : 'Business data reset',
        type: action === 'seed' ? 'success' : 'info',
      });
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Settings & Data Management</h1>
          <p className="text-sm text-slate-500">
            Configure modules, GST defaults, security status, JSON backups, and demo mode.
          </p>
        </div>
        {business.is_demo && <Badge variant="indigo">Sample Demo Mode Active</Badge>}
      </div>

      {/* Security & Integration Status */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-emerald-600" />
            System & Security Status
          </CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div className="rounded-xl border border-slate-200 p-3 flex items-center justify-between">
            <span className="font-medium text-slate-700">
              {envStatus.supabaseConfigured ? 'Supabase Auth & RLS' : 'Workspace Mode'}
            </span>
            <Badge variant="emerald">
              {envStatus.supabaseConfigured ? 'Connected' : 'Open Access (Local DB)'}
            </Badge>
          </div>
          <div className="rounded-xl border border-slate-200 p-3 flex items-center justify-between">
            <span className="font-medium text-slate-700">Google Gemini AI</span>
            <Badge variant={envStatus.geminiConfigured ? 'emerald' : 'amber'}>
              {envStatus.geminiConfigured ? `Connected (${envStatus.geminiModel})` : 'Key Missing'}
            </Badge>
          </div>
          <div className="rounded-xl border border-slate-200 p-3 flex items-center justify-between">
            <span className="font-medium text-slate-700">Financial Precision</span>
            <Badge variant="emerald">Integer Paise</Badge>
          </div>
        </CardContent>
      </Card>

      {/* Modules Toggle */}
      <Card id="modules">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Settings className="h-4 w-4 text-emerald-600" />
            Business Modules
          </CardTitle>
          <CardDescription>
            Enable or hide industry modules in your sidebar navigation anytime.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {ALL_MODULES.map((m) => {
            const on = activeMods.includes(m.key);
            return (
              <div
                key={m.key}
                className="flex items-center justify-between rounded-xl border border-slate-200 p-4"
              >
                <div className="pr-3">
                  <p className="text-sm font-semibold text-slate-900">{m.label}</p>
                  <p className="text-xs text-slate-500">{m.desc}</p>
                </div>
                <Button
                  size="sm"
                  variant={on ? 'default' : 'outline'}
                  onClick={() => toggleModule(m.key)}
                >
                  {on ? 'Enabled' : 'Enable'}
                </Button>
              </div>
            );
          })}
        </CardContent>
      </Card>

      {/* Business Profile + Billing Defaults */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Business Profile</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={saveBusiness} className="space-y-3">
              <div>
                <Label>Business Name</Label>
                <Input required value={bizName} onChange={(e) => setBizName(e.target.value)} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label>Phone</Label>
                  <Input required value={phone} onChange={(e) => setPhone(e.target.value)} />
                </div>
                <div>
                  <Label>State</Label>
                  <Input value={state} onChange={(e) => setState(e.target.value)} />
                </div>
              </div>
              <div>
                <Label>Address</Label>
                <Input value={address} onChange={(e) => setAddress(e.target.value)} />
              </div>
              <div>
                <Label>GSTIN</Label>
                <Input
                  value={gstin}
                  onChange={(e) => setGstin(e.target.value.toUpperCase())}
                  maxLength={15}
                />
              </div>
              <Button type="submit" disabled={busy}>
                Save Business Profile
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Invoice & Tax Defaults</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={saveBillingSettings} className="space-y-4">
              <div>
                <Label>Invoice Prefix</Label>
                <Input
                  required
                  value={prefix}
                  onChange={(e) => setPrefix(e.target.value.toUpperCase())}
                  maxLength={10}
                />
              </div>
              <div>
                <Label>Default GST Rate</Label>
                <Select
                  value={String(defaultGstBps)}
                  onChange={(e) => setDefaultGstBps(Number(e.target.value))}
                >
                  <option value="0">0%</option>
                  <option value="500">5%</option>
                  <option value="1200">12%</option>
                  <option value="1800">18%</option>
                  <option value="2800">28%</option>
                </Select>
              </div>
              <Button type="submit" disabled={busy}>
                Save Billing Settings
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>

      {/* Backup, Export, Import & Sample Demo Mode */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Database className="h-4 w-4 text-sky-600" />
            Backup, JSON Import & Sample Demo Mode
          </CardTitle>
          <CardDescription>
            Export all business data as JSON, restore from a Zod-validated backup, or explore with clearly-labelled sample data.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-3">
          <a
            href="/api/backup/export"
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-4 w-4" />
            Export JSON Backup
          </a>

          <label className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer">
            <Upload className="h-4 w-4" />
            Import Validated JSON
            <input
              type="file"
              accept="application/json"
              onChange={handleJsonImport}
              disabled={busy}
              className="hidden"
            />
          </label>

          <Button
            type="button"
            variant="secondary"
            disabled={busy}
            onClick={() => handleDemoAction('seed')}
          >
            <Sparkles className="h-4 w-4" />
            Load Sample Demo Data
          </Button>

          <Button
            type="button"
            variant="destructive"
            disabled={busy}
            onClick={() => handleDemoAction('reset')}
          >
            <RotateCcw className="h-4 w-4" />
            Reset Business Data
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}

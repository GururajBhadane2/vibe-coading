'use client';

import * as React from 'react';
import { Users, Plus, Search, Phone, Mail, Eye } from 'lucide-react';
import { formatINR } from '@/lib/money';
import { formatDateIN } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Input, Label } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Modal } from '@/components/ui/modal';
import { useToast } from '@/components/ui/toast';

export interface CustomerSummary {
  id: string;
  name: string;
  phone: string;
  email: string;
  address: string;
  gstin: string;
  notes: string;
  invoice_count: number;
  total_spent_paise: number;
  pending_paise: number;
  recent_invoices: Array<{
    id: string;
    invoice_number: string;
    total_paise: number;
    paid_paise: number;
    balance_paise: number;
    status: string;
    issued_at: string;
  }>;
}

export function CustomersClient({
  initialCustomers,
}: {
  initialCustomers: CustomerSummary[];
}) {
  const { toast } = useToast();
  const [customers, setCustomers] = React.useState(initialCustomers);
  const [search, setSearch] = React.useState('');
  const [createOpen, setCreateOpen] = React.useState(false);
  const [selected, setSelected] = React.useState<CustomerSummary | null>(null);

  const [name, setName] = React.useState('');
  const [phone, setPhone] = React.useState('');
  const [email, setEmail] = React.useState('');
  const [address, setAddress] = React.useState('');
  const [gstin, setGstin] = React.useState('');
  const [saving, setSaving] = React.useState(false);

  async function reload() {
    const res = await fetch('/api/customers');
    const json = await res.json();
    if (json.ok) {
      setCustomers(json.data.customers);
    }
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch('/api/customers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, phone, email, address, gstin }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        toast({ title: 'Could not add customer', description: json.error, type: 'error' });
        return;
      }
      toast({ title: 'Customer added', type: 'success' });
      setCreateOpen(false);
      setName('');
      setPhone('');
      setEmail('');
      setAddress('');
      setGstin('');
      await reload();
    } finally {
      setSaving(false);
    }
  }

  const totalPendingPaise = customers.reduce((s, c) => s + c.pending_paise, 0);
  const creditCount = customers.filter((c) => c.pending_paise > 0).length;

  const filtered = customers.filter((c) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      c.name.toLowerCase().includes(q) ||
      c.phone.toLowerCase().includes(q) ||
      c.email.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Customers</h1>
          <p className="text-sm text-slate-500">
            Track customer profiles, purchase history, and pending credit balances.
          </p>
        </div>
        <Button onClick={() => setCreateOpen(true)}>
          <Plus className="h-4 w-4" />
          Add Customer
        </Button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-5">
            <p className="text-xs font-medium text-slate-500">Total Customers</p>
            <p className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">{customers.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-xs font-medium text-slate-500">Total Money to Collect</p>
            <p className="text-2xl font-bold text-rose-600 mt-1 tabular-nums">
              {formatINR(totalPendingPaise)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-xs font-medium text-slate-500">Customers with Pending Credit</p>
            <p className="text-2xl font-bold text-amber-600 mt-1 tabular-nums">{creditCount}</p>
          </CardContent>
        </Card>
      </div>

      <div className="relative max-w-sm">
        <Search className="h-4 w-4 text-slate-400 absolute left-3 top-3" />
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search name, phone, or email..."
          className="pl-9"
        />
      </div>

      <Card>
        <CardContent className="p-0 overflow-x-auto">
          {filtered.length === 0 ? (
            <div className="p-12 text-center space-y-2">
              <Users className="h-10 w-10 text-slate-300 mx-auto" />
              <p className="text-sm font-semibold text-slate-700">No customers found</p>
            </div>
          ) : (
            <table className="w-full text-sm">
              <thead className="border-b border-slate-100 bg-slate-50/70 text-left text-xs font-semibold text-slate-500">
                <tr>
                  <th className="px-5 py-3.5">Customer</th>
                  <th className="px-4 py-3.5">Contact</th>
                  <th className="px-4 py-3.5 text-right">Invoices</th>
                  <th className="px-4 py-3.5 text-right">Total Spent</th>
                  <th className="px-4 py-3.5 text-right">Pending Balance</th>
                  <th className="px-5 py-3.5 text-right">History</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3.5 font-semibold text-slate-900">{c.name}</td>
                    <td className="px-4 py-3.5 text-xs text-slate-600 space-y-0.5">
                      {c.phone && (
                        <div className="flex items-center gap-1.5">
                          <Phone className="h-3 w-3 text-slate-400" />
                          <span>{c.phone}</span>
                        </div>
                      )}
                      {c.email && (
                        <div className="flex items-center gap-1.5">
                          <Mail className="h-3 w-3 text-slate-400" />
                          <span>{c.email}</span>
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-right tabular-nums">{c.invoice_count}</td>
                    <td className="px-4 py-3.5 text-right tabular-nums font-medium">
                      {formatINR(c.total_spent_paise)}
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      {c.pending_paise > 0 ? (
                        <Badge variant="rose" className="tabular-nums">
                          {formatINR(c.pending_paise)}
                        </Badge>
                      ) : (
                        <Badge variant="emerald">Settled</Badge>
                      )}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <Button size="sm" variant="outline" onClick={() => setSelected(c)}>
                        <Eye className="h-3.5 w-3.5" />
                        View
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Add New Customer">
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <Label>Customer Name *</Label>
            <Input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Rohit Sharma" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <Label>Phone</Label>
              <Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+91 98..." />
            </div>
            <div>
              <Label>Email</Label>
              <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="rohit@example.com" />
            </div>
          </div>
          <div>
            <Label>Address</Label>
            <Input value={address} onChange={(e) => setAddress(e.target.value)} />
          </div>
          <div>
            <Label>GSTIN (Optional)</Label>
            <Input value={gstin} onChange={(e) => setGstin(e.target.value.toUpperCase())} maxLength={15} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? 'Saving...' : 'Save Customer'}
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={`Purchase History — ${selected?.name ?? ''}`}
        maxWidthClass="max-w-2xl"
      >
        {selected && (
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-3 rounded-xl bg-slate-50 p-3 text-xs">
              <div>
                <p className="text-slate-500">Invoices</p>
                <p className="font-bold text-slate-900 text-sm">{selected.invoice_count}</p>
              </div>
              <div>
                <p className="text-slate-500">Total Purchased</p>
                <p className="font-bold text-slate-900 text-sm">{formatINR(selected.total_spent_paise)}</p>
              </div>
              <div>
                <p className="text-slate-500">Pending Credit</p>
                <p className="font-bold text-rose-600 text-sm">{formatINR(selected.pending_paise)}</p>
              </div>
            </div>

            {selected.recent_invoices.length === 0 ? (
              <p className="text-sm text-slate-500">No invoices recorded yet.</p>
            ) : (
              <table className="w-full text-xs">
                <thead className="border-b border-slate-100 text-slate-500 text-left">
                  <tr>
                    <th className="py-2">Invoice #</th>
                    <th className="py-2">Date</th>
                    <th className="py-2">Status</th>
                    <th className="py-2 text-right">Total</th>
                    <th className="py-2 text-right">Balance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {selected.recent_invoices.map((inv) => (
                    <tr key={inv.id}>
                      <td className="py-2 font-semibold">{inv.invoice_number}</td>
                      <td className="py-2 text-slate-500">{formatDateIN(inv.issued_at)}</td>
                      <td className="py-2">
                        <Badge
                          variant={
                            inv.status === 'paid'
                              ? 'emerald'
                              : inv.status === 'partial'
                              ? 'amber'
                              : 'sky'
                          }
                        >
                          {inv.status}
                        </Badge>
                      </td>
                      <td className="py-2 text-right tabular-nums">{formatINR(inv.total_paise)}</td>
                      <td className="py-2 text-right tabular-nums text-rose-600">
                        {formatINR(inv.balance_paise)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}

'use client';

import * as React from 'react';
import Link from 'next/link';
import { Truck, Plus, IndianRupee, ScanLine, Clock } from 'lucide-react';
import type { Supplier, SupplierInvoice, PaymentMethod } from '@/types/database';
import { formatINR, rupeesToPaise } from '@/lib/money';
import { formatDateIN, daysUntil, toISODate } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Input, Label, Select } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Modal } from '@/components/ui/modal';
import { useToast } from '@/components/ui/toast';

export function SupplierClient({
  initialSuppliers,
  initialInvoices,
}: {
  initialSuppliers: Supplier[];
  initialInvoices: SupplierInvoice[];
}) {
  const { toast } = useToast();
  const [suppliers, setSuppliers] = React.useState(initialSuppliers);
  const [invoices, setInvoices] = React.useState(initialInvoices);

  const [supModal, setSupModal] = React.useState(false);
  const [invModal, setInvModal] = React.useState(false);
  const [payInvoice, setPayInvoice] = React.useState<SupplierInvoice | null>(null);

  // Supplier form
  const [supName, setSupName] = React.useState('');
  const [contactName, setContactName] = React.useState('');
  const [phone, setPhone] = React.useState('');
  const [leadDays, setLeadDays] = React.useState('3');

  // Purchase invoice form
  const [selSupplierId, setSelSupplierId] = React.useState(initialSuppliers[0]?.id ?? '');
  const [invNumber, setInvNumber] = React.useState('');
  const [invDate, setInvDate] = React.useState(toISODate());
  const [dueDate, setDueDate] = React.useState(toISODate());
  const [totalRupees, setTotalRupees] = React.useState('');
  const [taxRupees, setTaxRupees] = React.useState('0');

  // Payment form
  const [payRupees, setPayRupees] = React.useState('');
  const [payMethod, setPayMethod] = React.useState<PaymentMethod>('bank_transfer');
  const [payRef, setPayRef] = React.useState('');
  const [saving, setSaving] = React.useState(false);

  async function reload() {
    const res = await fetch('/api/suppliers');
    const json = await res.json();
    if (json.ok) {
      setSuppliers(json.data.suppliers);
      setInvoices(json.data.supplierInvoices);
    }
  }

  async function handleAddSupplier(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch('/api/suppliers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: supName,
          contactName,
          phone,
          leadTimeDays: Number(leadDays || 3),
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        toast({ title: 'Error', description: json.error, type: 'error' });
        return;
      }
      toast({ title: 'Supplier added', type: 'success' });
      setSupModal(false);
      setSupName('');
      setContactName('');
      setPhone('');
      await reload();
    } finally {
      setSaving(false);
    }
  }

  async function handleAddInvoice(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const totalPaise = rupeesToPaise(totalRupees);
      const taxPaise = rupeesToPaise(taxRupees || '0');
      const res = await fetch('/api/supplier-invoices', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          supplierId: selSupplierId,
          invoiceNumber: invNumber,
          invoiceDate: invDate,
          dueDate,
          subtotalPaise: Math.max(0, totalPaise - taxPaise),
          taxPaise,
          totalPaise,
          paidPaise: 0,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        toast({ title: 'Error', description: json.error, type: 'error' });
        return;
      }
      toast({ title: 'Purchase invoice recorded', type: 'success' });
      setInvModal(false);
      setInvNumber('');
      setTotalRupees('');
      await reload();
    } finally {
      setSaving(false);
    }
  }

  async function handlePaySupplier(e: React.FormEvent) {
    e.preventDefault();
    if (!payInvoice) return;
    setSaving(true);
    try {
      const res = await fetch('/api/supplier-payments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          supplierInvoiceId: payInvoice.id,
          amountPaise: rupeesToPaise(payRupees),
          method: payMethod,
          reference: payRef,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        toast({ title: 'Payment error', description: json.error, type: 'error' });
        return;
      }
      toast({ title: 'Supplier payment recorded', type: 'success' });
      setPayInvoice(null);
      setPayRupees('');
      setPayRef('');
      await reload();
    } finally {
      setSaving(false);
    }
  }

  const prioritized = [...invoices].sort((a, b) => {
    if (a.balance_paise === 0 && b.balance_paise > 0) return 1;
    if (a.balance_paise > 0 && b.balance_paise === 0) return -1;
    return a.due_date.localeCompare(b.due_date);
  });

  const outstandingPaise = invoices.reduce((s, i) => s + Number(i.balance_paise), 0);
  const overdueInvoices = invoices.filter(
    (i) => i.balance_paise > 0 && daysUntil(i.due_date) < 0
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Suppliers & Payables</h1>
          <p className="text-sm text-slate-500">
            Manage vendors, purchase bills, due dates, part payments, and overdue prioritization.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/intelligence"
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <ScanLine className="h-4 w-4 text-emerald-600" />
            AI Scan Bill
          </Link>
          <Button variant="outline" onClick={() => setSupModal(true)}>
            <Plus className="h-4 w-4" />
            Add Supplier
          </Button>
          <Button onClick={() => setInvModal(true)} disabled={suppliers.length === 0}>
            <Plus className="h-4 w-4" />
            Record Purchase Bill
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-5">
            <p className="text-xs text-slate-500">Total Suppliers</p>
            <p className="text-2xl font-bold mt-1 tabular-nums">{suppliers.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-xs text-slate-500">Total Outstanding Payables</p>
            <p className="text-2xl font-bold text-amber-600 mt-1 tabular-nums">
              {formatINR(outstandingPaise)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-xs text-slate-500">Overdue Priority Bills</p>
            <p className="text-2xl font-bold text-rose-600 mt-1 tabular-nums">
              {overdueInvoices.length}
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center gap-2">
          <Clock className="h-4 w-4 text-rose-500" />
          <CardTitle>Purchase Invoices (Overdue Prioritized First)</CardTitle>
        </CardHeader>
        <CardContent className="p-0 overflow-x-auto">
          {prioritized.length === 0 ? (
            <div className="p-10 text-center space-y-2">
              <Truck className="h-9 w-9 text-slate-300 mx-auto" />
              <p className="text-sm text-slate-500">No supplier purchase invoices yet.</p>
            </div>
          ) : (
            <table className="w-full text-sm">
              <thead className="border-b border-slate-100 bg-slate-50/70 text-left text-xs text-slate-500">
                <tr>
                  <th className="px-5 py-3">Bill #</th>
                  <th className="px-4 py-3">Supplier</th>
                  <th className="px-4 py-3">Due Date</th>
                  <th className="px-4 py-3">Priority</th>
                  <th className="px-4 py-3 text-right">Total</th>
                  <th className="px-4 py-3 text-right">Balance</th>
                  <th className="px-5 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {prioritized.map((inv) => {
                  const daysLeft = daysUntil(inv.due_date);
                  const isOverdue = inv.balance_paise > 0 && daysLeft < 0;
                  return (
                    <tr key={inv.id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3 font-semibold">{inv.invoice_number}</td>
                      <td className="px-4 py-3">{inv.supplier?.name ?? 'Supplier'}</td>
                      <td className="px-4 py-3 text-xs text-slate-500">
                        {formatDateIN(inv.due_date)}
                      </td>
                      <td className="px-4 py-3">
                        {inv.balance_paise === 0 ? (
                          <Badge variant="emerald">Paid</Badge>
                        ) : isOverdue ? (
                          <Badge variant="rose">Overdue {Math.abs(daysLeft)}d</Badge>
                        ) : daysLeft <= 5 ? (
                          <Badge variant="amber">Due in {daysLeft}d</Badge>
                        ) : (
                          <Badge variant="sky">{inv.status}</Badge>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums">
                        {formatINR(inv.total_paise)}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums font-semibold text-rose-600">
                        {formatINR(inv.balance_paise)}
                      </td>
                      <td className="px-5 py-3 text-right">
                        {inv.balance_paise > 0 && (
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => {
                              setPayInvoice(inv);
                              setPayRupees((inv.balance_paise / 100).toString());
                            }}
                          >
                            <IndianRupee className="h-3.5 w-3.5" />
                            Pay
                          </Button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>

      {/* Add Supplier Modal */}
      <Modal open={supModal} onClose={() => setSupModal(false)} title="Add Supplier">
        <form onSubmit={handleAddSupplier} className="space-y-4">
          <div>
            <Label>Supplier Name *</Label>
            <Input required value={supName} onChange={(e) => setSupName(e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Contact Person</Label>
              <Input value={contactName} onChange={(e) => setContactName(e.target.value)} />
            </div>
            <div>
              <Label>Phone</Label>
              <Input value={phone} onChange={(e) => setPhone(e.target.value)} />
            </div>
          </div>
          <div>
            <Label>Delivery Lead Time (Days)</Label>
            <Input
              type="number"
              min="0"
              value={leadDays}
              onChange={(e) => setLeadDays(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setSupModal(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              Save Supplier
            </Button>
          </div>
        </form>
      </Modal>

      {/* Add Purchase Invoice Modal */}
      <Modal open={invModal} onClose={() => setInvModal(false)} title="Record Purchase Invoice">
        <form onSubmit={handleAddInvoice} className="space-y-4">
          <div>
            <Label>Supplier *</Label>
            <Select
              required
              value={selSupplierId}
              onChange={(e) => setSelSupplierId(e.target.value)}
            >
              {suppliers.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </Select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Invoice Number *</Label>
              <Input required value={invNumber} onChange={(e) => setInvNumber(e.target.value)} />
            </div>
            <div>
              <Label>Total Amount (₹) *</Label>
              <Input
                type="number"
                step="0.01"
                required
                value={totalRupees}
                onChange={(e) => setTotalRupees(e.target.value)}
              />
            </div>
            <div>
              <Label>Invoice Date *</Label>
              <Input type="date" required value={invDate} onChange={(e) => setInvDate(e.target.value)} />
            </div>
            <div>
              <Label>Due Date *</Label>
              <Input type="date" required value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
            </div>
            <div>
              <Label>GST Included (₹)</Label>
              <Input
                type="number"
                step="0.01"
                value={taxRupees}
                onChange={(e) => setTaxRupees(e.target.value)}
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setInvModal(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              Save Bill
            </Button>
          </div>
        </form>
      </Modal>

      {/* Record Supplier Payment Modal */}
      <Modal
        open={Boolean(payInvoice)}
        onClose={() => setPayInvoice(null)}
        title={`Pay Supplier — ${payInvoice?.invoice_number ?? ''}`}
        description={`Balance: ${formatINR(payInvoice?.balance_paise ?? 0)}`}
      >
        <form onSubmit={handlePaySupplier} className="space-y-4">
          <div>
            <Label>Payment Amount (₹)</Label>
            <Input
              type="number"
              step="0.01"
              required
              value={payRupees}
              onChange={(e) => setPayRupees(e.target.value)}
            />
          </div>
          <div>
            <Label>Method</Label>
            <Select
              value={payMethod}
              onChange={(e) => setPayMethod(e.target.value as PaymentMethod)}
            >
              <option value="bank_transfer">Bank Transfer / NEFT / IMPS</option>
              <option value="upi">UPI</option>
              <option value="cash">Cash</option>
              <option value="card">Card</option>
            </Select>
          </div>
          <div>
            <Label>Reference / UTR</Label>
            <Input value={payRef} onChange={(e) => setPayRef(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setPayInvoice(null)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              Confirm Payment
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

'use client';

import * as React from 'react';
import { Wallet, Plus, Trash2, Download } from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import type { Expense, PaymentMethod } from '@/types/database';
import { formatINR, rupeesToPaise } from '@/lib/money';
import { formatDateIN, toISODate } from '@/lib/utils';
import { escapeCsvCell } from '@/lib/security';
import { Button } from '@/components/ui/button';
import { Input, Label, Select } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Modal } from '@/components/ui/modal';
import { useToast } from '@/components/ui/toast';

const EXPENSE_CATEGORIES = [
  'Rent',
  'Salaries & Wages',
  'Electricity & Utilities',
  'Inventory & Supplies',
  'Marketing',
  'Transport & Delivery',
  'Maintenance',
  'Software & Subscriptions',
  'Miscellaneous',
];

export function ExpensesClient({ initialExpenses }: { initialExpenses: Expense[] }) {
  const { toast } = useToast();
  const [expenses, setExpenses] = React.useState<Expense[]>(initialExpenses);
  const [modalOpen, setModalOpen] = React.useState(false);
  const [categoryFilter, setCategoryFilter] = React.useState('all');

  const [category, setCategory] = React.useState('Rent');
  const [amountRupees, setAmountRupees] = React.useState('');
  const [expenseDate, setExpenseDate] = React.useState(toISODate());
  const [paymentMethod, setPaymentMethod] = React.useState<PaymentMethod>('upi');
  const [vendorName, setVendorName] = React.useState('');
  const [description, setDescription] = React.useState('');
  const [saving, setSaving] = React.useState(false);

  async function reload() {
    const res = await fetch('/api/expenses');
    const json = await res.json();
    if (json.ok) setExpenses(json.data.expenses);
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    let amountPaise = 0;
    try {
      amountPaise = rupeesToPaise(amountRupees);
    } catch {
      toast({ title: 'Invalid amount', type: 'error' });
      return;
    }

    setSaving(true);
    try {
      const res = await fetch('/api/expenses', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          category,
          amountPaise,
          expenseDate,
          paymentMethod,
          vendorName,
          description,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        toast({ title: 'Could not save expense', description: json.error, type: 'error' });
        return;
      }
      toast({ title: 'Expense recorded', type: 'success' });
      setModalOpen(false);
      setAmountRupees('');
      setVendorName('');
      setDescription('');
      await reload();
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    if (!confirm('Delete this expense entry?')) return;
    const res = await fetch(`/api/expenses/${id}`, { method: 'DELETE' });
    const json = await res.json();
    if (json.ok) {
      toast({ title: 'Expense deleted', type: 'info' });
      await reload();
    }
  }

  function exportCsv() {
    const header = ['Date', 'Category', 'Vendor', 'Description', 'Payment Method', 'Amount (INR)'].join(',');
    const rows = expenses.map((e) =>
      [
        escapeCsvCell(e.expense_date),
        escapeCsvCell(e.category),
        escapeCsvCell(e.vendor_name),
        escapeCsvCell(e.description),
        escapeCsvCell(e.payment_method),
        escapeCsvCell((e.amount_paise / 100).toFixed(2)),
      ].join(',')
    );
    const blob = new Blob([[header, ...rows].join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `bizos-expenses-${toISODate()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const todayIso = toISODate();
  const monthPrefix = todayIso.slice(0, 7);
  const todayPaise = expenses
    .filter((e) => e.expense_date === todayIso)
    .reduce((s, e) => s + e.amount_paise, 0);
  const monthPaise = expenses
    .filter((e) => e.expense_date.startsWith(monthPrefix))
    .reduce((s, e) => s + e.amount_paise, 0);

  const byCategory = Object.entries(
    expenses.reduce<Record<string, number>>((acc, e) => {
      acc[e.category] = (acc[e.category] ?? 0) + e.amount_paise;
      return acc;
    }, {})
  )
    .map(([name, amountPaise]) => ({
      name,
      amountRupees: Math.round(amountPaise / 100),
      amountPaise,
    }))
    .sort((a, b) => b.amountPaise - a.amountPaise);

  const filtered = expenses.filter((e) =>
    categoryFilter === 'all' ? true : e.category === categoryFilter
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Expenses</h1>
          <p className="text-sm text-slate-500">
            Track operating costs, utilities, rent, and staff payouts in integer paise.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={exportCsv}>
            <Download className="h-4 w-4" />
            Export CSV
          </Button>
          <Button onClick={() => setModalOpen(true)}>
            <Plus className="h-4 w-4" />
            Add Expense
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-5">
            <p className="text-xs font-medium text-slate-500">Today&apos;s Expenses</p>
            <p className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">
              {formatINR(todayPaise)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-xs font-medium text-slate-500">This Month</p>
            <p className="text-2xl font-bold text-amber-600 mt-1 tabular-nums">
              {formatINR(monthPaise)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-xs font-medium text-slate-500">Top Category</p>
            <p className="text-lg font-bold text-slate-900 mt-1 truncate">
              {byCategory[0]?.name ?? '—'}
            </p>
          </CardContent>
        </Card>
      </div>

      {byCategory.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Expenses by Category</CardTitle>
          </CardHeader>
          <CardContent className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={byCategory.slice(0, 6)}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#64748B' }} />
                <YAxis tick={{ fontSize: 12, fill: '#64748B' }} />
                <Tooltip
                  formatter={(value) => [`₹${Number(value).toLocaleString('en-IN')}`, 'Amount']}
                />
                <Bar dataKey="amountRupees" fill="#059669" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      )}

      <div className="flex items-center gap-3">
        <Select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="w-56"
        >
          <option value="all">All Categories</option>
          {EXPENSE_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </Select>
      </div>

      <Card>
        <CardContent className="p-0 overflow-x-auto">
          {filtered.length === 0 ? (
            <div className="p-12 text-center space-y-2">
              <Wallet className="h-10 w-10 text-slate-300 mx-auto" />
              <p className="text-sm font-semibold text-slate-700">No expenses logged yet</p>
            </div>
          ) : (
            <table className="w-full text-sm">
              <thead className="border-b border-slate-100 bg-slate-50/70 text-left text-xs font-semibold text-slate-500">
                <tr>
                  <th className="px-5 py-3.5">Date</th>
                  <th className="px-4 py-3.5">Category</th>
                  <th className="px-4 py-3.5">Description</th>
                  <th className="px-4 py-3.5">Method</th>
                  <th className="px-4 py-3.5 text-right">Amount</th>
                  <th className="px-5 py-3.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((exp) => (
                  <tr key={exp.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3.5 text-xs text-slate-500">
                      {formatDateIN(exp.expense_date)}
                    </td>
                    <td className="px-4 py-3.5">
                      <Badge variant="default">{exp.category}</Badge>
                    </td>
                    <td className="px-4 py-3.5 text-slate-700">
                      <p className="font-medium">{exp.description || exp.vendor_name || '—'}</p>
                      {exp.vendor_name && exp.description && (
                        <p className="text-xs text-slate-400">{exp.vendor_name}</p>
                      )}
                    </td>
                    <td className="px-4 py-3.5 uppercase text-xs text-slate-500">
                      {exp.payment_method}
                    </td>
                    <td className="px-4 py-3.5 text-right tabular-nums font-semibold text-slate-900">
                      {formatINR(exp.amount_paise)}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => handleDelete(exp.id)}
                      >
                        <Trash2 className="h-3.5 w-3.5 text-rose-500" />
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Record Expense">
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <Label>Category *</Label>
              <Select value={category} onChange={(e) => setCategory(e.target.value)}>
                {EXPENSE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label>Amount (₹) *</Label>
              <Input
                type="number"
                step="0.01"
                min="0.01"
                required
                value={amountRupees}
                onChange={(e) => setAmountRupees(e.target.value)}
              />
            </div>
            <div>
              <Label>Date *</Label>
              <Input
                type="date"
                required
                value={expenseDate}
                onChange={(e) => setExpenseDate(e.target.value)}
              />
            </div>
            <div>
              <Label>Payment Method</Label>
              <Select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
              >
                <option value="upi">UPI</option>
                <option value="cash">Cash</option>
                <option value="bank_transfer">Bank Transfer</option>
                <option value="card">Card</option>
              </Select>
            </div>
          </div>
          <div>
            <Label>Vendor / Payee</Label>
            <Input
              value={vendorName}
              onChange={(e) => setVendorName(e.target.value)}
              placeholder="MSEB Electricity / Landlord"
            />
          </div>
          <div>
            <Label>Description</Label>
            <Input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Monthly shop rent"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? 'Saving...' : 'Save Expense'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

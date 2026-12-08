'use client';

import * as React from 'react';
import {
  Plus,
  Trash2,
  ReceiptText,
  IndianRupee,
  Printer,
  CheckCircle2,
} from 'lucide-react';
import type { Business, Customer, Invoice, Product, PaymentMethod } from '@/types/database';
import {
  calculateInvoiceTotals,
  calculateLineItemTotals,
  formatINR,
  rupeesToPaise,
  bpsToPercentLabel,
} from '@/lib/money';
import { formatDateTimeIN } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Input, Label, Select } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Modal } from '@/components/ui/modal';
import { useToast } from '@/components/ui/toast';

interface CartLine {
  key: string;
  productId: string | null;
  description: string;
  quantity: number;
  unitPricePaise: number;
  gstRateBps: number;
  discountPaise: number;
  availableStock: number | null;
  isService: boolean;
}

export function BillingClient({
  business,
  products,
  customers,
  initialInvoices,
  defaultGstBps,
}: {
  business: Business;
  products: Product[];
  customers: Customer[];
  initialInvoices: Invoice[];
  defaultGstBps: number;
}) {
  const { toast } = useToast();
  const [tab, setTab] = React.useState<'pos' | 'invoices'>('pos');
  const [invoices, setInvoices] = React.useState<Invoice[]>(initialInvoices);
  const [statusFilter, setStatusFilter] = React.useState<string>('all');

  // POS State
  const [customerId, setCustomerId] = React.useState<string>('');
  const [lines, setLines] = React.useState<CartLine[]>([]);
  const [invoiceDiscountRupees, setInvoiceDiscountRupees] = React.useState('0');
  const [paymentMode, setPaymentMode] = React.useState<'paid' | 'credit' | 'partial'>('paid');
  const [partialPaidRupees, setPartialPaidRupees] = React.useState('0');
  const [paymentMethod, setPaymentMethod] = React.useState<PaymentMethod>('upi');
  const [dueDate, setDueDate] = React.useState('');
  const [notes, setNotes] = React.useState('');
  const [submitting, setSubmitting] = React.useState(false);

  // Payment Collection Modal
  const [collectInvoice, setCollectInvoice] = React.useState<Invoice | null>(null);
  const [collectRupees, setCollectRupees] = React.useState('');
  const [collectMethod, setCollectMethod] = React.useState<PaymentMethod>('upi');
  const [collectRef, setCollectRef] = React.useState('');

  // Print Receipt Modal
  const [receiptInvoice, setReceiptInvoice] = React.useState<Invoice | null>(null);

  function addProductLine(p: Product) {
    setLines((prev) => {
      const existingIdx = prev.findIndex((l) => l.productId === p.id);
      if (existingIdx >= 0) {
        const next = [...prev];
        next[existingIdx] = {
          ...next[existingIdx],
          quantity: next[existingIdx].quantity + 1,
        };
        return next;
      }
      return [
        ...prev,
        {
          key: `${p.id}-${Date.now()}`,
          productId: p.id,
          description: p.name,
          quantity: 1,
          unitPricePaise: p.selling_price_paise,
          gstRateBps: p.gst_rate_bps,
          discountPaise: 0,
          availableStock: p.is_service ? null : Number(p.stock_quantity),
          isService: p.is_service,
        },
      ];
    });
  }

  function addCustomLine() {
    setLines((prev) => [
      ...prev,
      {
        key: `custom-${Date.now()}`,
        productId: null,
        description: 'Custom Item / Service',
        quantity: 1,
        unitPricePaise: 0,
        gstRateBps: defaultGstBps,
        discountPaise: 0,
        availableStock: null,
        isService: true,
      },
    ]);
  }

  const discountPaise = (() => {
    try {
      return Math.max(0, rupeesToPaise(invoiceDiscountRupees || '0'));
    } catch {
      return 0;
    }
  })();

  const computedTotals = React.useMemo(() => {
    if (lines.length === 0) return null;
    try {
      const base = calculateInvoiceTotals(
        lines.map((l) => ({
          quantity: l.quantity > 0 ? l.quantity : 1,
          unitPricePaise: l.unitPricePaise,
          gstRateBps: l.gstRateBps,
          discountPaise: l.discountPaise,
        })),
        discountPaise,
        0
      );

      let paidPaise = 0;
      if (paymentMode === 'paid') paidPaise = base.totalPaise;
      if (paymentMode === 'partial') {
        try {
          paidPaise = Math.min(base.totalPaise, Math.max(0, rupeesToPaise(partialPaidRupees || '0')));
        } catch {
          paidPaise = 0;
        }
      }

      return calculateInvoiceTotals(
        lines.map((l) => ({
          quantity: l.quantity > 0 ? l.quantity : 1,
          unitPricePaise: l.unitPricePaise,
          gstRateBps: l.gstRateBps,
          discountPaise: l.discountPaise,
        })),
        discountPaise,
        paidPaise
      );
    } catch {
      return null;
    }
  }, [lines, discountPaise, paymentMode, partialPaidRupees]);

  async function refreshInvoices() {
    const res = await fetch('/api/invoices');
    const json = await res.json();
    if (json.ok) {
      setInvoices(json.data.invoices);
    }
  }

  async function handleCreateInvoice(e: React.FormEvent) {
    e.preventDefault();
    if (lines.length === 0 || !computedTotals) {
      toast({ title: 'Add at least one item', type: 'error' });
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/invoices', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerId: customerId || null,
          sourceModule: 'core',
          discountPaise,
          paidPaise: computedTotals.paidPaise,
          paymentMethod,
          dueDate: dueDate || null,
          notes,
          items: lines.map((l) => ({
            productId: l.productId,
            description: l.description,
            quantity: l.quantity,
            unitPricePaise: l.unitPricePaise,
            gstRateBps: l.gstRateBps,
            discountPaise: l.discountPaise,
          })),
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        toast({ title: 'Billing failed', description: json.error, type: 'error' });
        return;
      }

      toast({
        title: `Invoice ${json.data.result.invoice_number} created`,
        description: `Total ${formatINR(json.data.result.total_paise)} (${json.data.result.status})`,
        type: 'success',
      });
      setLines([]);
      setInvoiceDiscountRupees('0');
      setPartialPaidRupees('0');
      setNotes('');
      await refreshInvoices();
      setTab('invoices');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRecordPayment(e: React.FormEvent) {
    e.preventDefault();
    if (!collectInvoice) return;
    let amountPaise = 0;
    try {
      amountPaise = rupeesToPaise(collectRupees);
    } catch {
      toast({ title: 'Invalid payment amount', type: 'error' });
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/payments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          invoiceId: collectInvoice.id,
          amountPaise,
          method: collectMethod,
          reference: collectRef,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        toast({ title: 'Payment error', description: json.error, type: 'error' });
        return;
      }
      toast({ title: 'Payment recorded', type: 'success' });
      setCollectInvoice(null);
      setCollectRupees('');
      setCollectRef('');
      await refreshInvoices();
    } finally {
      setSubmitting(false);
    }
  }

  const filteredInvoices = invoices.filter((inv) =>
    statusFilter === 'all' ? true : inv.status === statusFilter
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 no-print">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Billing & Invoices</h1>
          <p className="text-sm text-slate-500">
            GST-compliant billing with integer-paise precision and atomic inventory deduction.
          </p>
        </div>

        <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1">
          <button
            type="button"
            onClick={() => setTab('pos')}
            className={`px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
              tab === 'pos' ? 'bg-emerald-600 text-white' : 'text-slate-600'
            }`}
          >
            + Create Bill
          </button>
          <button
            type="button"
            onClick={() => setTab('invoices')}
            className={`px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
              tab === 'invoices' ? 'bg-emerald-600 text-white' : 'text-slate-600'
            }`}
          >
            Invoices ({invoices.length})
          </button>
        </div>
      </div>

      {tab === 'pos' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Quick Product Picker */}
          <Card className="lg:col-span-5">
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>Select Products</CardTitle>
              <Button size="sm" variant="outline" onClick={addCustomLine}>
                <Plus className="h-3.5 w-3.5" />
                Custom Line
              </Button>
            </CardHeader>
            <CardContent className="space-y-2 max-h-[520px] overflow-y-auto">
              {products.length === 0 ? (
                <p className="text-xs text-slate-500 py-6 text-center">
                  No products yet. Add products or click &quot;Custom Line&quot; above.
                </p>
              ) : (
                products.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => addProductLine(p)}
                    disabled={!p.is_service && Number(p.stock_quantity) <= 0}
                    className="w-full flex items-center justify-between rounded-xl border border-slate-200 p-3 text-left hover:border-emerald-500 hover:bg-emerald-50/40 disabled:opacity-50 cursor-pointer transition-colors"
                  >
                    <div>
                      <p className="text-sm font-semibold text-slate-900">{p.name}</p>
                      <p className="text-xs text-slate-500">
                        GST {bpsToPercentLabel(p.gst_rate_bps)} ·{' '}
                        {p.is_service ? 'Service' : `Stock: ${p.stock_quantity} ${p.unit}`}
                      </p>
                    </div>
                    <span className="text-sm font-bold text-emerald-700 tabular-nums">
                      {formatINR(p.selling_price_paise)}
                    </span>
                  </button>
                ))
              )}
            </CardContent>
          </Card>

          {/* Bill Builder */}
          <Card className="lg:col-span-7">
            <CardHeader>
              <CardTitle>Invoice Builder</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleCreateInvoice} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <Label>Customer</Label>
                    <Select value={customerId} onChange={(e) => setCustomerId(e.target.value)}>
                      <option value="">Walk-in Customer</option>
                      {customers.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name} {c.phone ? `(${c.phone})` : ''}
                        </option>
                      ))}
                    </Select>
                  </div>
                  <div>
                    <Label>Payment Status</Label>
                    <Select
                      value={paymentMode}
                      onChange={(e) =>
                        setPaymentMode(e.target.value as 'paid' | 'credit' | 'partial')
                      }
                    >
                      <option value="paid">Paid in Full</option>
                      <option value="credit">Credit (Pay Later)</option>
                      <option value="partial">Partial Payment</option>
                    </Select>
                  </div>
                </div>

                {lines.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-200 p-8 text-center text-xs text-slate-500">
                    Click products on the left to add them to this bill.
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {lines.map((l, idx) => {
                      const calc = calculateLineItemTotals({
                        quantity: l.quantity > 0 ? l.quantity : 1,
                        unitPricePaise: l.unitPricePaise,
                        gstRateBps: l.gstRateBps,
                        discountPaise: l.discountPaise,
                      });
                      return (
                        <div
                          key={l.key}
                          className="rounded-xl border border-slate-200 p-3 space-y-2 bg-slate-50/50"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <Input
                              value={l.description}
                              onChange={(e) => {
                                const next = [...lines];
                                next[idx] = { ...l, description: e.target.value };
                                setLines(next);
                              }}
                              className="h-8 text-xs font-semibold"
                            />
                            <button
                              type="button"
                              onClick={() => setLines(lines.filter((x) => x.key !== l.key))}
                              className="p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                          <div className="grid grid-cols-4 gap-2 items-end">
                            <div>
                              <Label className="text-[11px]">Qty</Label>
                              <Input
                                type="number"
                                step="0.001"
                                min="0.001"
                                value={l.quantity}
                                onChange={(e) => {
                                  const next = [...lines];
                                  next[idx] = { ...l, quantity: Number(e.target.value) || 0 };
                                  setLines(next);
                                }}
                                className="h-8 text-xs"
                              />
                            </div>
                            <div>
                              <Label className="text-[11px]">Rate (₹)</Label>
                              <Input
                                type="number"
                                step="0.01"
                                min="0"
                                value={(l.unitPricePaise / 100).toString()}
                                onChange={(e) => {
                                  const next = [...lines];
                                  try {
                                    next[idx] = {
                                      ...l,
                                      unitPricePaise: rupeesToPaise(e.target.value || '0'),
                                    };
                                    setLines(next);
                                  } catch {
                                    // wait for valid input
                                  }
                                }}
                                className="h-8 text-xs"
                              />
                            </div>
                            <div>
                              <Label className="text-[11px]">GST %</Label>
                              <Select
                                value={(l.gstRateBps / 100).toString()}
                                onChange={(e) => {
                                  const next = [...lines];
                                  next[idx] = {
                                    ...l,
                                    gstRateBps: Math.round(Number(e.target.value) * 100),
                                  };
                                  setLines(next);
                                }}
                                className="h-8 text-xs"
                              >
                                <option value="0">0%</option>
                                <option value="5">5%</option>
                                <option value="12">12%</option>
                                <option value="18">18%</option>
                                <option value="28">28%</option>
                              </Select>
                            </div>
                            <div className="text-right">
                              <p className="text-[10px] text-slate-500">Line Total</p>
                              <p className="text-sm font-bold tabular-nums text-slate-900">
                                {formatINR(calc.lineTotalPaise)}
                              </p>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <Label>Invoice Discount (₹)</Label>
                    <Input
                      type="number"
                      step="0.01"
                      min="0"
                      value={invoiceDiscountRupees}
                      onChange={(e) => setInvoiceDiscountRupees(e.target.value)}
                    />
                  </div>
                  {paymentMode !== 'credit' && (
                    <div>
                      <Label>Payment Method</Label>
                      <Select
                        value={paymentMethod}
                        onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                      >
                        <option value="upi">UPI</option>
                        <option value="cash">Cash</option>
                        <option value="card">Card</option>
                        <option value="bank_transfer">Bank Transfer</option>
                      </Select>
                    </div>
                  )}
                  {paymentMode === 'partial' && (
                    <div>
                      <Label>Amount Paid Now (₹)</Label>
                      <Input
                        type="number"
                        step="0.01"
                        min="0"
                        value={partialPaidRupees}
                        onChange={(e) => setPartialPaidRupees(e.target.value)}
                      />
                    </div>
                  )}
                  {paymentMode !== 'paid' && (
                    <div>
                      <Label>Due Date</Label>
                      <Input
                        type="date"
                        value={dueDate}
                        onChange={(e) => setDueDate(e.target.value)}
                      />
                    </div>
                  )}
                </div>

                {computedTotals && (
                  <div className="rounded-2xl bg-slate-900 text-white p-4 space-y-1.5 text-sm">
                    <div className="flex justify-between text-slate-300">
                      <span>Subtotal</span>
                      <span className="tabular-nums">{formatINR(computedTotals.subtotalPaise)}</span>
                    </div>
                    <div className="flex justify-between text-slate-300">
                      <span>GST</span>
                      <span className="tabular-nums">{formatINR(computedTotals.taxPaise)}</span>
                    </div>
                    {computedTotals.discountPaise > 0 && (
                      <div className="flex justify-between text-emerald-300">
                        <span>Discount</span>
                        <span className="tabular-nums">-{formatINR(computedTotals.discountPaise)}</span>
                      </div>
                    )}
                    <div className="flex justify-between text-base font-bold pt-1.5 border-t border-slate-700">
                      <span>Grand Total</span>
                      <span className="tabular-nums">{formatINR(computedTotals.totalPaise)}</span>
                    </div>
                    <div className="flex justify-between text-xs text-slate-300">
                      <span>Paid: {formatINR(computedTotals.paidPaise)}</span>
                      <span>Balance Due: {formatINR(computedTotals.balancePaise)}</span>
                    </div>
                  </div>
                )}

                <Button
                  type="submit"
                  className="w-full"
                  size="lg"
                  disabled={submitting || lines.length === 0}
                >
                  <CheckCircle2 className="h-4 w-4" />
                  {submitting ? 'Processing Bill...' : 'Generate Invoice & Update Stock'}
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {['all', 'paid', 'partial', 'credit'].map((st) => (
              <Button
                key={st}
                size="sm"
                variant={statusFilter === st ? 'default' : 'outline'}
                onClick={() => setStatusFilter(st)}
                className="capitalize"
              >
                {st}
              </Button>
            ))}
          </div>

          <Card>
            <CardContent className="p-0 overflow-x-auto">
              {filteredInvoices.length === 0 ? (
                <div className="p-12 text-center space-y-2">
                  <ReceiptText className="h-10 w-10 text-slate-300 mx-auto" />
                  <p className="text-sm font-semibold text-slate-700">No invoices yet</p>
                </div>
              ) : (
                <table className="w-full text-sm">
                  <thead className="border-b border-slate-100 bg-slate-50/70 text-left text-xs font-semibold text-slate-500">
                    <tr>
                      <th className="px-5 py-3.5">Invoice #</th>
                      <th className="px-4 py-3.5">Customer</th>
                      <th className="px-4 py-3.5">Date</th>
                      <th className="px-4 py-3.5">Status</th>
                      <th className="px-4 py-3.5 text-right">Total</th>
                      <th className="px-4 py-3.5 text-right">Balance</th>
                      <th className="px-5 py-3.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredInvoices.map((inv) => (
                      <tr key={inv.id} className="hover:bg-slate-50/70">
                        <td className="px-5 py-3.5 font-semibold text-slate-900">
                          {inv.invoice_number}
                        </td>
                        <td className="px-4 py-3.5 text-slate-700">
                          {inv.customer?.name ?? 'Walk-in Customer'}
                        </td>
                        <td className="px-4 py-3.5 text-xs text-slate-500">
                          {formatDateTimeIN(inv.issued_at)}
                        </td>
                        <td className="px-4 py-3.5">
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
                        <td className="px-4 py-3.5 text-right tabular-nums font-semibold">
                          {formatINR(inv.total_paise)}
                        </td>
                        <td className="px-4 py-3.5 text-right tabular-nums text-rose-600 font-medium">
                          {inv.balance_paise > 0 ? formatINR(inv.balance_paise) : '—'}
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <div className="inline-flex gap-1.5">
                            {inv.balance_paise > 0 && inv.status !== 'cancelled' && (
                              <Button
                                size="sm"
                                variant="secondary"
                                onClick={() => {
                                  setCollectInvoice(inv);
                                  setCollectRupees((inv.balance_paise / 100).toString());
                                }}
                              >
                                <IndianRupee className="h-3.5 w-3.5" />
                                Collect
                              </Button>
                            )}
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => setReceiptInvoice(inv)}
                            >
                              <Printer className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* Collect Payment Modal */}
      <Modal
        open={Boolean(collectInvoice)}
        onClose={() => setCollectInvoice(null)}
        title={`Collect Payment — ${collectInvoice?.invoice_number ?? ''}`}
        description={`Outstanding balance: ${formatINR(collectInvoice?.balance_paise ?? 0)}`}
      >
        <form onSubmit={handleRecordPayment} className="space-y-4">
          <div>
            <Label>Amount Received (₹)</Label>
            <Input
              type="number"
              step="0.01"
              min="0.01"
              required
              value={collectRupees}
              onChange={(e) => setCollectRupees(e.target.value)}
            />
          </div>
          <div>
            <Label>Payment Method</Label>
            <Select
              value={collectMethod}
              onChange={(e) => setCollectMethod(e.target.value as PaymentMethod)}
            >
              <option value="upi">UPI</option>
              <option value="cash">Cash</option>
              <option value="card">Card</option>
              <option value="bank_transfer">Bank Transfer</option>
            </Select>
          </div>
          <div>
            <Label>Reference / UTR (Optional)</Label>
            <Input
              value={collectRef}
              onChange={(e) => setCollectRef(e.target.value)}
              placeholder="UPI Ref #..."
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setCollectInvoice(null)}>
              Cancel
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? 'Recording...' : 'Record Payment'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Printable Tax Invoice Modal */}
      <Modal
        open={Boolean(receiptInvoice)}
        onClose={() => setReceiptInvoice(null)}
        title={`Tax Invoice ${receiptInvoice?.invoice_number ?? ''}`}
        maxWidthClass="max-w-xl"
      >
        {receiptInvoice && (
          <div className="space-y-4 text-sm">
            <div className="flex justify-between border-b border-slate-200 pb-3">
              <div>
                <p className="font-bold text-base text-slate-900">{business.name}</p>
                <p className="text-xs text-slate-500">{business.address}</p>
                {business.gstin && (
                  <p className="text-xs font-mono text-slate-600">GSTIN: {business.gstin}</p>
                )}
              </div>
              <div className="text-right text-xs">
                <p className="font-bold text-slate-900">{receiptInvoice.invoice_number}</p>
                <p className="text-slate-500">{formatDateTimeIN(receiptInvoice.issued_at)}</p>
                <p className="mt-1 font-semibold">
                  To: {receiptInvoice.customer?.name ?? 'Walk-in Customer'}
                </p>
              </div>
            </div>

            <div className="space-y-1.5 border-b border-slate-200 pb-3 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-500">Subtotal</span>
                <span className="tabular-nums">{formatINR(receiptInvoice.subtotal_paise)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">GST</span>
                <span className="tabular-nums">{formatINR(receiptInvoice.tax_paise)}</span>
              </div>
              {receiptInvoice.discount_paise > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>Discount</span>
                  <span className="tabular-nums">-{formatINR(receiptInvoice.discount_paise)}</span>
                </div>
              )}
              <div className="flex justify-between font-bold text-sm text-slate-900 pt-1">
                <span>Total</span>
                <span className="tabular-nums">{formatINR(receiptInvoice.total_paise)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Paid</span>
                <span className="tabular-nums">{formatINR(receiptInvoice.paid_paise)}</span>
              </div>
              <div className="flex justify-between text-rose-600 font-semibold">
                <span>Balance</span>
                <span className="tabular-nums">{formatINR(receiptInvoice.balance_paise)}</span>
              </div>
            </div>

            <div className="flex justify-end gap-2 no-print">
              <Button variant="outline" onClick={() => window.print()}>
                <Printer className="h-4 w-4" />
                Print Invoice
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

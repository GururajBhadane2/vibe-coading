'use client';

import * as React from 'react';
import { UploadCloud, CheckCircle2, FileText, Trash2 } from 'lucide-react';
import { formatINR, rupeesToPaise } from '@/lib/money';
import { toISODate } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Input, Label } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/components/ui/toast';
import { SetupRequiredCard } from '@/components/layout/setup-banner';

interface ExtractedItem {
  productName: string;
  quantity: number;
  unitPricePaise: number;
  gstRateBps: number;
  lineTotalPaise: number;
}

interface ExtractedDraft {
  supplierName: string;
  invoiceNumber: string;
  invoiceDate: string;
  dueDate: string;
  gstPaise: number;
  totalPaise: number;
  confidenceNote: string;
  items: ExtractedItem[];
}

export function InvoiceScannerPanel({
  geminiConfigured,
}: {
  geminiConfigured: boolean;
}) {
  const { toast } = useToast();
  const [scanning, setScanning] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [draft, setDraft] = React.useState<ExtractedDraft | null>(null);
  const [addStock, setAddStock] = React.useState(true);

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setScanning(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await fetch('/api/ai/scan-invoice', {
        method: 'POST',
        body: formData,
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        toast({ title: 'Scan failed', description: json.error, type: 'error' });
        return;
      }

      const ext = json.data.extracted;
      setDraft({
        supplierName: ext.supplierName,
        invoiceNumber: ext.invoiceNumber,
        invoiceDate: ext.invoiceDate,
        dueDate: ext.dueDate ?? toISODate(),
        gstPaise: ext.gstPaise,
        totalPaise: ext.totalPaise,
        confidenceNote: ext.confidenceNote ?? '',
        items: ext.items,
      });
      toast({
        title: 'Invoice extracted — review required',
        description: 'Verify all fields below before saving.',
        type: 'info',
      });
    } finally {
      setScanning(false);
      e.target.value = '';
    }
  }

  async function handleConfirmSave(e: React.FormEvent) {
    e.preventDefault();
    if (!draft) return;
    setSaving(true);
    try {
      const res = await fetch('/api/ai/scan-invoice/confirm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          supplierName: draft.supplierName,
          invoiceNumber: draft.invoiceNumber,
          invoiceDate: draft.invoiceDate,
          dueDate: draft.dueDate,
          gstPaise: draft.gstPaise,
          totalPaise: draft.totalPaise,
          addStock,
          items: draft.items.map((it) => ({
            productName: it.productName,
            quantity: it.quantity,
            unitPricePaise: it.unitPricePaise,
            gstRateBps: it.gstRateBps,
          })),
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        toast({ title: 'Save failed', description: json.error, type: 'error' });
        return;
      }
      toast({
        title: 'Verified purchase invoice saved',
        description: addStock ? 'Supplier payable & inventory updated.' : 'Supplier payable recorded.',
        type: 'success',
      });
      setDraft(null);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-4">
      {!geminiConfigured && (
        <SetupRequiredCard
          kind="gemini"
          title="Gemini Vision Required for Invoice Scanning"
          message="Configure GEMINI_API_KEY in server environment variables to scan purchase invoices and PDFs."
        />
      )}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FileText className="h-4 w-4 text-emerald-600" />
            AI Purchase Invoice Scanner (Gemini Vision)
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <label className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50/70 p-8 cursor-pointer hover:border-emerald-500 transition-colors">
            <UploadCloud className="h-8 w-8 text-emerald-600 mb-2" />
            <p className="text-sm font-semibold text-slate-800">
              {scanning ? 'Extracting bill with Gemini Vision...' : 'Upload Supplier Invoice (PNG, JPG, WEBP, PDF)'}
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Max 5 MB · Extracted fields open in an editable verification screen before saving
            </p>
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp,application/pdf"
              onChange={handleFileUpload}
              disabled={scanning}
              className="hidden"
            />
          </label>

          {draft && (
            <form onSubmit={handleConfirmSave} className="space-y-4 border-t border-slate-200 pt-5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Badge variant="amber">Unverified Draft — Review & Edit</Badge>
                  {draft.confidenceNote && (
                    <span className="text-xs text-slate-500">{draft.confidenceNote}</span>
                  )}
                </div>
                <Button type="button" size="sm" variant="ghost" onClick={() => setDraft(null)}>
                  Discard
                </Button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <Label>Supplier Name *</Label>
                  <Input
                    required
                    value={draft.supplierName}
                    onChange={(e) => setDraft({ ...draft, supplierName: e.target.value })}
                  />
                </div>
                <div>
                  <Label>Invoice Number *</Label>
                  <Input
                    required
                    value={draft.invoiceNumber}
                    onChange={(e) => setDraft({ ...draft, invoiceNumber: e.target.value })}
                  />
                </div>
                <div>
                  <Label>Invoice Date *</Label>
                  <Input
                    type="date"
                    required
                    value={draft.invoiceDate}
                    onChange={(e) => setDraft({ ...draft, invoiceDate: e.target.value })}
                  />
                </div>
                <div>
                  <Label>Due Date *</Label>
                  <Input
                    type="date"
                    required
                    value={draft.dueDate}
                    onChange={(e) => setDraft({ ...draft, dueDate: e.target.value })}
                  />
                </div>
                <div>
                  <Label>GST (₹)</Label>
                  <Input
                    type="number"
                    step="0.01"
                    value={(draft.gstPaise / 100).toString()}
                    onChange={(e) => {
                      try {
                        setDraft({ ...draft, gstPaise: rupeesToPaise(e.target.value || '0') });
                      } catch {
                        // wait
                      }
                    }}
                  />
                </div>
                <div>
                  <Label>Total Amount (₹)</Label>
                  <Input
                    type="number"
                    step="0.01"
                    value={(draft.totalPaise / 100).toString()}
                    onChange={(e) => {
                      try {
                        setDraft({ ...draft, totalPaise: rupeesToPaise(e.target.value || '0') });
                      } catch {
                        // wait
                      }
                    }}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label>Extracted Line Items ({draft.items.length})</Label>
                {draft.items.map((it, idx) => (
                  <div
                    key={idx}
                    className="grid grid-cols-12 gap-2 items-center rounded-xl border border-slate-200 p-2.5"
                  >
                    <Input
                      className="col-span-5 h-8 text-xs"
                      value={it.productName}
                      onChange={(e) => {
                        const next = [...draft.items];
                        next[idx] = { ...it, productName: e.target.value };
                        setDraft({ ...draft, items: next });
                      }}
                    />
                    <Input
                      type="number"
                      step="0.001"
                      className="col-span-2 h-8 text-xs"
                      value={it.quantity}
                      onChange={(e) => {
                        const next = [...draft.items];
                        next[idx] = { ...it, quantity: Number(e.target.value) || 1 };
                        setDraft({ ...draft, items: next });
                      }}
                    />
                    <Input
                      type="number"
                      step="0.01"
                      className="col-span-3 h-8 text-xs"
                      value={(it.unitPricePaise / 100).toString()}
                      onChange={(e) => {
                        try {
                          const next = [...draft.items];
                          next[idx] = {
                            ...it,
                            unitPricePaise: rupeesToPaise(e.target.value || '0'),
                          };
                          setDraft({ ...draft, items: next });
                        } catch {
                          // wait
                        }
                      }}
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setDraft({
                          ...draft,
                          items: draft.items.filter((_, i) => i !== idx),
                        })
                      }
                      className="col-span-2 flex justify-end text-rose-500 hover:text-rose-700"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>

              <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
                <input
                  type="checkbox"
                  checked={addStock}
                  onChange={(e) => setAddStock(e.target.checked)}
                />
                Automatically add verified quantities into Product Inventory
              </label>

              <div className="flex items-center justify-between pt-2">
                <p className="text-xs text-slate-500">
                  Verified Total: <strong className="text-slate-900">{formatINR(draft.totalPaise)}</strong>
                </p>
                <Button type="submit" disabled={saving}>
                  <CheckCircle2 className="h-4 w-4" />
                  {saving ? 'Saving...' : 'Verify & Save Purchase Invoice'}
                </Button>
              </div>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

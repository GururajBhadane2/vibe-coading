'use client';

import * as React from 'react';
import Image from 'next/image';
import {
  Package,
  Plus,
  Search,
  AlertTriangle,
  ArrowUpDown,
  Edit3,
  Trash2,
  History,
} from 'lucide-react';
import type { Product, ProductCategory } from '@/types/database';
import { formatINR, rupeesToPaise, bpsToPercentLabel } from '@/lib/money';
import { formatDateTimeIN } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Input, Label, Select } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Modal } from '@/components/ui/modal';
import { useToast } from '@/components/ui/toast';

interface SupplierLite {
  id: string;
  name: string;
}

interface MovementRow {
  id: string;
  movement_type: string;
  quantity_delta: number;
  balance_after: number;
  reason: string;
  created_at: string;
  product?: { name: string; sku: string } | null;
}

export function ProductsClient({
  initialProducts,
  initialCategories,
  suppliers,
  initialMovements,
}: {
  initialProducts: Product[];
  initialCategories: ProductCategory[];
  suppliers: SupplierLite[];
  initialMovements: MovementRow[];
}) {
  const { toast } = useToast();
  const [products, setProducts] = React.useState<Product[]>(initialProducts);
  const [categories, setCategories] = React.useState<ProductCategory[]>(initialCategories);
  const [movements, setMovements] = React.useState<MovementRow[]>(initialMovements);
  const [search, setSearch] = React.useState('');
  const [filterLowStock, setFilterLowStock] = React.useState(false);
  const [activeTab, setActiveTab] = React.useState<'catalog' | 'ledger'>('catalog');

  const [productModalOpen, setProductModalOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<Product | null>(null);
  const [stockModalProduct, setStockModalProduct] = React.useState<Product | null>(null);

  // Form states
  const [name, setName] = React.useState('');
  const [sku, setSku] = React.useState('');
  const [categoryName, setCategoryName] = React.useState('');
  const [supplierId, setSupplierId] = React.useState('');
  const [unit, setUnit] = React.useState('pcs');
  const [costRupees, setCostRupees] = React.useState('');
  const [sellingRupees, setSellingRupees] = React.useState('');
  const [gstPct, setGstPct] = React.useState('18');
  const [stockQty, setStockQty] = React.useState('0');
  const [minStock, setMinStock] = React.useState('5');
  const [imageUrl, setImageUrl] = React.useState('');
  const [isService, setIsService] = React.useState(false);
  const [saving, setSaving] = React.useState(false);

  // Stock adjustment state
  const [adjType, setAdjType] = React.useState<'purchase' | 'adjustment' | 'return'>('purchase');
  const [adjDelta, setAdjDelta] = React.useState('');
  const [adjReason, setAdjReason] = React.useState('');

  async function reload() {
    const res = await fetch('/api/products');
    const json = await res.json();
    if (json.ok) {
      setProducts(json.data.products);
      setCategories(json.data.categories);
      setMovements(json.data.movements);
    }
  }

  function openCreate() {
    setEditing(null);
    setName('');
    setSku('');
    setCategoryName('');
    setSupplierId('');
    setUnit('pcs');
    setCostRupees('');
    setSellingRupees('');
    setGstPct('18');
    setStockQty('0');
    setMinStock('5');
    setImageUrl('');
    setIsService(false);
    setProductModalOpen(true);
  }

  function openEdit(p: Product) {
    setEditing(p);
    setName(p.name);
    setSku(p.sku);
    setCategoryName(p.category?.name ?? '');
    setSupplierId(p.supplier_id ?? '');
    setUnit(p.unit);
    setCostRupees((p.cost_price_paise / 100).toString());
    setSellingRupees((p.selling_price_paise / 100).toString());
    setGstPct((p.gst_rate_bps / 100).toString());
    setStockQty(String(p.stock_quantity));
    setMinStock(String(p.min_stock));
    setImageUrl(p.image_url ?? '');
    setIsService(p.is_service);
    setProductModalOpen(true);
  }

  async function handleSaveProduct(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        name,
        sku,
        categoryName,
        supplierId: supplierId || null,
        unit,
        costPricePaise: rupeesToPaise(costRupees || '0'),
        sellingPricePaise: rupeesToPaise(sellingRupees || '0'),
        gstRateBps: Math.round(Number(gstPct || 0) * 100),
        stockQuantity: Number(stockQty || 0),
        minStock: Number(minStock || 0),
        imageUrl,
        isService,
      };

      const url = editing ? `/api/products/${editing.id}` : '/api/products';
      const method = editing ? 'PATCH' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        toast({ title: 'Could not save product', description: json.error, type: 'error' });
        return;
      }

      toast({
        title: editing ? 'Product updated' : 'Product added',
        type: 'success',
      });
      setProductModalOpen(false);
      await reload();
    } catch (err) {
      toast({
        title: 'Invalid input',
        description: err instanceof Error ? err.message : 'Check form values',
        type: 'error',
      });
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteProduct(p: Product) {
    if (!confirm(`Archive "${p.name}" from active catalog?`)) return;
    const res = await fetch(`/api/products/${p.id}`, { method: 'DELETE' });
    const json = await res.json();
    if (json.ok) {
      toast({ title: 'Product archived', type: 'info' });
      await reload();
    } else {
      toast({ title: 'Error', description: json.error, type: 'error' });
    }
  }

  async function handleAdjustStock(e: React.FormEvent) {
    e.preventDefault();
    if (!stockModalProduct) return;
    const delta = Number(adjDelta);
    if (!Number.isFinite(delta) || delta === 0) {
      toast({ title: 'Enter a non-zero quantity', type: 'error' });
      return;
    }

    setSaving(true);
    try {
      const res = await fetch('/api/products/adjust-stock', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          productId: stockModalProduct.id,
          quantityDelta: delta,
          movementType: adjType,
          reason: adjReason || `${adjType} adjustment`,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        toast({ title: 'Stock update blocked', description: json.error, type: 'error' });
        return;
      }
      toast({ title: 'Stock updated', type: 'success' });
      setStockModalProduct(null);
      setAdjDelta('');
      setAdjReason('');
      await reload();
    } finally {
      setSaving(false);
    }
  }

  const lowStockProducts = products.filter(
    (p) => !p.is_service && Number(p.stock_quantity) <= Number(p.min_stock)
  );
  const totalCostValuePaise = products.reduce(
    (sum, p) => sum + (p.is_service ? 0 : Math.round(Number(p.stock_quantity) * p.cost_price_paise)),
    0
  );
  const totalRetailValuePaise = products.reduce(
    (sum, p) => sum + (p.is_service ? 0 : Math.round(Number(p.stock_quantity) * p.selling_price_paise)),
    0
  );

  const filtered = products.filter((p) => {
    if (filterLowStock && (p.is_service || Number(p.stock_quantity) > Number(p.min_stock))) {
      return false;
    }
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      p.name.toLowerCase().includes(q) ||
      p.sku.toLowerCase().includes(q) ||
      (p.category?.name ?? '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Products & Stock</h1>
          <p className="text-sm text-slate-500">
            Manage SKUs, cost & selling prices, GST slabs, and real-time inventory ledger.
          </p>
        </div>
        <Button onClick={openCreate}>
          <Plus className="h-4 w-4" />
          Add Product / Service
        </Button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-5">
            <p className="text-xs font-medium text-slate-500">Active Products & Services</p>
            <p className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">{products.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-xs font-medium text-slate-500">Low Stock Alerts</p>
            <p className="text-2xl font-bold text-rose-600 mt-1 tabular-nums">
              {lowStockProducts.length}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-xs font-medium text-slate-500">Inventory Value (Cost)</p>
            <p className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">
              {formatINR(totalCostValuePaise)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-xs font-medium text-slate-500">Potential Retail Value</p>
            <p className="text-2xl font-bold text-emerald-600 mt-1 tabular-nums">
              {formatINR(totalRetailValuePaise)}
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1">
          <button
            type="button"
            onClick={() => setActiveTab('catalog')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
              activeTab === 'catalog'
                ? 'bg-emerald-600 text-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Catalog ({products.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('ledger')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'ledger'
                ? 'bg-emerald-600 text-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <History className="h-3.5 w-3.5" />
            Stock Ledger
          </button>
        </div>

        {activeTab === 'catalog' && (
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative">
              <Search className="h-4 w-4 text-slate-400 absolute left-3 top-3" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search SKU, name, category..."
                className="pl-9 w-64"
              />
            </div>
            <Button
              variant={filterLowStock ? 'destructive' : 'outline'}
              size="sm"
              onClick={() => setFilterLowStock((v) => !v)}
            >
              <AlertTriangle className="h-3.5 w-3.5" />
              Low Stock ({lowStockProducts.length})
            </Button>
          </div>
        )}
      </div>

      {activeTab === 'catalog' ? (
        <Card>
          <CardContent className="p-0 overflow-x-auto">
            {filtered.length === 0 ? (
              <div className="p-12 text-center space-y-2">
                <Package className="h-10 w-10 text-slate-300 mx-auto" />
                <p className="text-sm font-semibold text-slate-700">No products found</p>
                <p className="text-xs text-slate-500">
                  Add your first product or load sample data from Settings.
                </p>
              </div>
            ) : (
              <table className="w-full text-sm">
                <thead className="border-b border-slate-100 bg-slate-50/70 text-left text-xs font-semibold text-slate-500">
                  <tr>
                    <th className="px-5 py-3.5">Product</th>
                    <th className="px-4 py-3.5">Category</th>
                    <th className="px-4 py-3.5 text-right">Cost</th>
                    <th className="px-4 py-3.5 text-right">Selling</th>
                    <th className="px-4 py-3.5 text-right">GST</th>
                    <th className="px-4 py-3.5 text-right">Stock</th>
                    <th className="px-5 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filtered.map((p) => {
                    const isLow =
                      !p.is_service && Number(p.stock_quantity) <= Number(p.min_stock);
                    return (
                      <tr key={p.id} className="hover:bg-slate-50/70">
                        <td className="px-5 py-3.5">
                          <div className="flex items-center gap-3">
                            {p.image_url ? (
                              <Image
                                src={p.image_url}
                                alt={p.name}
                                width={36}
                                height={36}
                                className="h-9 w-9 rounded-lg object-cover border border-slate-200"
                              />
                            ) : (
                              <div className="h-9 w-9 rounded-lg bg-slate-100 text-slate-500 flex items-center justify-center shrink-0">
                                <Package className="h-4 w-4" />
                              </div>
                            )}
                            <div>
                              <p className="font-semibold text-slate-900">{p.name}</p>
                              <p className="text-xs text-slate-500">
                                {p.sku ? `SKU: ${p.sku}` : 'No SKU'} · {p.unit}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3.5 text-slate-600">
                          {p.category?.name ?? 'Uncategorized'}
                        </td>
                        <td className="px-4 py-3.5 text-right tabular-nums text-slate-600">
                          {formatINR(p.cost_price_paise)}
                        </td>
                        <td className="px-4 py-3.5 text-right tabular-nums font-semibold text-slate-900">
                          {formatINR(p.selling_price_paise)}
                        </td>
                        <td className="px-4 py-3.5 text-right tabular-nums text-slate-600">
                          {bpsToPercentLabel(p.gst_rate_bps)}
                        </td>
                        <td className="px-4 py-3.5 text-right">
                          {p.is_service ? (
                            <Badge variant="sky">Service</Badge>
                          ) : (
                            <Badge variant={isLow ? 'rose' : 'emerald'}>
                              {p.stock_quantity} {p.unit}
                            </Badge>
                          )}
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <div className="inline-flex items-center gap-1">
                            {!p.is_service && (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => {
                                  setStockModalProduct(p);
                                  setAdjDelta('');
                                  setAdjReason('');
                                }}
                                title="Adjust Stock"
                              >
                                <ArrowUpDown className="h-3.5 w-3.5" />
                              </Button>
                            )}
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => openEdit(p)}
                              title="Edit"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => handleDeleteProduct(p)}
                              title="Archive"
                            >
                              <Trash2 className="h-3.5 w-3.5 text-rose-500" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>Recent Inventory Movements</CardTitle>
          </CardHeader>
          <CardContent className="p-0 overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-slate-100 bg-slate-50/70 text-left text-xs font-semibold text-slate-500">
                <tr>
                  <th className="px-5 py-3">Date</th>
                  <th className="px-4 py-3">Product</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3 text-right">Change</th>
                  <th className="px-4 py-3 text-right">Balance After</th>
                  <th className="px-5 py-3">Reason</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {movements.map((m) => (
                  <tr key={m.id}>
                    <td className="px-5 py-3 text-xs text-slate-500">
                      {formatDateTimeIN(m.created_at)}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-900">
                      {m.product?.name ?? 'Product'}
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={m.quantity_delta >= 0 ? 'emerald' : 'amber'}>
                        {m.movement_type}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums font-semibold">
                      {m.quantity_delta > 0 ? `+${m.quantity_delta}` : m.quantity_delta}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums">
                      {m.balance_after}
                    </td>
                    <td className="px-5 py-3 text-slate-600 text-xs">{m.reason}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}

      {/* Add / Edit Product Modal */}
      <Modal
        open={productModalOpen}
        onClose={() => setProductModalOpen(false)}
        title={editing ? 'Edit Product' : 'Add Product or Service'}
      >
        <form onSubmit={handleSaveProduct} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="sm:col-span-2">
              <Label>Product Name *</Label>
              <Input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Maggi Noodles 70g"
              />
            </div>
            <div>
              <Label>SKU</Label>
              <Input
                value={sku}
                onChange={(e) => setSku(e.target.value)}
                placeholder="MAG-070"
              />
            </div>
            <div>
              <Label>Category</Label>
              <Input
                list="bizos-categories"
                value={categoryName}
                onChange={(e) => setCategoryName(e.target.value)}
                placeholder="Snacks, Beverages..."
              />
              <datalist id="bizos-categories">
                {categories.map((c) => (
                  <option key={c.id} value={c.name} />
                ))}
              </datalist>
            </div>
            <div>
              <Label>Cost Price (₹) *</Label>
              <Input
                type="number"
                step="0.01"
                min="0"
                required
                value={costRupees}
                onChange={(e) => setCostRupees(e.target.value)}
              />
            </div>
            <div>
              <Label>Selling Price (₹) *</Label>
              <Input
                type="number"
                step="0.01"
                min="0"
                required
                value={sellingRupees}
                onChange={(e) => setSellingRupees(e.target.value)}
              />
            </div>
            <div>
              <Label>GST Slab (%)</Label>
              <Select value={gstPct} onChange={(e) => setGstPct(e.target.value)}>
                <option value="0">0% (Exempt)</option>
                <option value="5">5%</option>
                <option value="12">12%</option>
                <option value="18">18%</option>
                <option value="28">28%</option>
              </Select>
            </div>
            <div>
              <Label>Unit</Label>
              <Input value={unit} onChange={(e) => setUnit(e.target.value)} placeholder="pcs, kg, L" />
            </div>
            {!editing && !isService && (
              <div>
                <Label>Opening Stock</Label>
                <Input
                  type="number"
                  step="0.001"
                  min="0"
                  value={stockQty}
                  onChange={(e) => setStockQty(e.target.value)}
                />
              </div>
            )}
            {!isService && (
              <div>
                <Label>Minimum Stock Alert</Label>
                <Input
                  type="number"
                  step="0.001"
                  min="0"
                  value={minStock}
                  onChange={(e) => setMinStock(e.target.value)}
                />
              </div>
            )}
            <div>
              <Label>Supplier</Label>
              <Select value={supplierId} onChange={(e) => setSupplierId(e.target.value)}>
                <option value="">None</option>
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label>Product Image URL (Optional)</Label>
              <Input
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                placeholder="https://..."
              />
            </div>
            <label className="sm:col-span-2 flex items-center gap-2 text-xs font-medium text-slate-700 pt-1">
              <input
                type="checkbox"
                checked={isService}
                onChange={(e) => setIsService(e.target.checked)}
                className="rounded border-slate-300"
              />
              This is a service item (does not track physical stock)
            </label>
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <Button type="button" variant="outline" onClick={() => setProductModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? 'Saving...' : editing ? 'Save Changes' : 'Create Product'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Stock Adjustment Modal */}
      <Modal
        open={Boolean(stockModalProduct)}
        onClose={() => setStockModalProduct(null)}
        title={`Adjust Stock — ${stockModalProduct?.name ?? ''}`}
        description={`Current stock: ${stockModalProduct?.stock_quantity ?? 0} ${stockModalProduct?.unit ?? ''}`}
      >
        <form onSubmit={handleAdjustStock} className="space-y-4">
          <div>
            <Label>Movement Type</Label>
            <Select
              value={adjType}
              onChange={(e) => setAdjType(e.target.value as 'purchase' | 'adjustment' | 'return')}
            >
              <option value="purchase">Stock Purchase (+)</option>
              <option value="return">Customer Return (+)</option>
              <option value="adjustment">Manual Audit Adjustment (+/-)</option>
            </Select>
          </div>
          <div>
            <Label>Quantity Delta (negative to deduct)</Label>
            <Input
              type="number"
              step="0.001"
              required
              value={adjDelta}
              onChange={(e) => setAdjDelta(e.target.value)}
              placeholder="e.g. 20 or -2"
            />
          </div>
          <div>
            <Label>Reason</Label>
            <Input
              value={adjReason}
              onChange={(e) => setAdjReason(e.target.value)}
              placeholder="Restock from distributor"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setStockModalProduct(null)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? 'Updating...' : 'Apply Stock Update'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

'use client';

import * as React from 'react';
import { Coffee, Plus, UtensilsCrossed, ChefHat, Sparkles, Receipt } from 'lucide-react';
import type {
  Product,
  RecipeWithIngredients,
  RestaurantOrder,
  RestaurantTable,
} from '@/types/database';
import { formatINR } from '@/lib/money';
import { Button } from '@/components/ui/button';
import { Input, Label, Select } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Modal } from '@/components/ui/modal';
import { useToast } from '@/components/ui/toast';

export function CafeClient({
  initialTables,
  initialOrders,
  products,
  initialRecipes,
}: {
  initialTables: RestaurantTable[];
  initialOrders: RestaurantOrder[];
  products: Product[];
  initialRecipes: RecipeWithIngredients[];
}) {
  const { toast } = useToast();
  const [tab, setTab] = React.useState<'floor' | 'kds' | 'recipes'>('floor');
  const [tables, setTables] = React.useState(initialTables);
  const [orders, setOrders] = React.useState(initialOrders);
  const [recipes, setRecipes] = React.useState(initialRecipes);

  const [tableModal, setTableModal] = React.useState(false);
  const [orderModal, setOrderModal] = React.useState(false);
  const [recipeModal, setRecipeModal] = React.useState(false);

  // Table form
  const [tableNumber, setTableNumber] = React.useState('');
  const [capacity, setCapacity] = React.useState('4');

  // Order form
  const [orderTableId, setOrderTableId] = React.useState(initialTables[0]?.id ?? '');
  const [orderCart, setOrderCart] = React.useState<
    Array<{ productId: string; itemName: string; quantity: number; unitPricePaise: number }>
  >([]);

  // Recipe form
  const [dishId, setDishId] = React.useState(products[0]?.id ?? '');
  const [ingId, setIngId] = React.useState(products[0]?.id ?? '');
  const [ingQty, setIngQty] = React.useState('0.2');
  const [ingUnit, setIngUnit] = React.useState('kg');

  const [saving, setSaving] = React.useState(false);

  async function reload() {
    const res = await fetch('/api/cafe');
    const json = await res.json();
    if (json.ok) {
      setTables(json.data.tables);
      setOrders(json.data.orders);
      setRecipes(json.data.recipes);
    }
  }

  async function postCafe(payload: Record<string, unknown>, msg: string) {
    setSaving(true);
    try {
      const res = await fetch('/api/cafe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        toast({ title: 'Café action failed', description: json.error, type: 'error' });
        return false;
      }
      toast({ title: msg, type: 'success' });
      await reload();
      return true;
    } finally {
      setSaving(false);
    }
  }

  const recipeAnalytics = React.useMemo(() => {
    return recipes.map((r) => {
      const selling = r.product?.selling_price_paise ?? 0;
      const foodCostPaise = r.ingredients.reduce((sum, ing) => {
        const unitCost = ing.ingredient?.cost_price_paise ?? 0;
        return sum + Math.round(Number(ing.quantity_per_serving) * unitCost);
      }, 0);
      const foodCostPct = selling > 0 ? Math.round((foodCostPaise / selling) * 100) : 0;
      const marginPaise = selling - foodCostPaise;
      const recommendation =
        foodCostPct > 40
          ? 'High food cost (>40%): optimize portion or revise menu price.'
          : foodCostPct <= 25
          ? 'Star dish: promote as chef special or combo upsell.'
          : 'Healthy margin: keep as core menu anchor.';
      return {
        ...r,
        sellingPaise: selling,
        foodCostPaise,
        foodCostPct,
        marginPaise,
        recommendation,
      };
    });
  }, [recipes]);

  const activeKdsOrders = orders.filter(
    (o) => o.status !== 'billed' && o.status !== 'cancelled'
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold text-slate-900">Café / Restaurant</h1>
            <Badge variant="emerald">KDS + Shared Billing</Badge>
          </div>
          <p className="text-sm text-slate-500">
            Table floorplan, live Kitchen Display System, recipe food-cost %, and AI menu recommendations.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => setTableModal(true)}>
            <Plus className="h-4 w-4" /> Add Table
          </Button>
          <Button variant="outline" onClick={() => setRecipeModal(true)} disabled={products.length === 0}>
            <ChefHat className="h-4 w-4" /> Add Recipe
          </Button>
          <Button onClick={() => setOrderModal(true)} disabled={products.length === 0}>
            <Plus className="h-4 w-4" /> New KOT Order
          </Button>
        </div>
      </div>

      <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1">
        {[
          { key: 'floor', label: `Tables & Orders (${tables.length})` },
          { key: 'kds', label: `Kitchen Display (${activeKdsOrders.length})` },
          { key: 'recipes', label: `Recipes & Menu AI (${recipes.length})` },
        ].map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key as 'floor' | 'kds' | 'recipes')}
            className={`px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
              tab === t.key ? 'bg-emerald-600 text-white' : 'text-slate-600'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'floor' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <Card className="lg:col-span-5">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <UtensilsCrossed className="h-4 w-4 text-emerald-600" />
                Floor Tables
              </CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {tables.length === 0 ? (
                <p className="col-span-full text-xs text-slate-500 py-6 text-center">
                  Add dining tables to track dine-in occupancy.
                </p>
              ) : (
                tables.map((t) => (
                  <div
                    key={t.id}
                    className="rounded-xl border border-slate-200 p-3 space-y-1.5 bg-slate-50/50"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-900">{t.table_number}</span>
                      <Badge variant={t.status === 'available' ? 'emerald' : 'amber'}>
                        {t.status}
                      </Badge>
                    </div>
                    <p className="text-xs text-slate-500">Seats {t.capacity}</p>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          <Card className="lg:col-span-7">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Coffee className="h-4 w-4 text-sky-600" />
                Recent Café Orders
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0 overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="border-b border-slate-100 bg-slate-50/70 text-left text-xs text-slate-500">
                  <tr>
                    <th className="px-5 py-3">Order #</th>
                    <th className="px-4 py-3">Table</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Total</th>
                    <th className="px-5 py-3 text-right">Billing</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {orders.slice(0, 12).map((o) => (
                    <tr key={o.id}>
                      <td className="px-5 py-3 font-semibold">{o.order_number}</td>
                      <td className="px-4 py-3">{o.table?.table_number ?? o.order_type}</td>
                      <td className="px-4 py-3">
                        <Badge variant={o.status === 'billed' ? 'emerald' : 'amber'}>
                          {o.status}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums">
                        {formatINR(o.total_paise)}
                      </td>
                      <td className="px-5 py-3 text-right">
                        {o.status !== 'billed' && o.status !== 'cancelled' && (
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() =>
                              postCafe(
                                {
                                  action: 'bill_order',
                                  orderId: o.id,
                                  paidPaise: Math.round(o.total_paise * 1.05),
                                  paymentMethod: 'upi',
                                },
                                `Order ${o.order_number} billed & stock updated`
                              )
                            }
                          >
                            <Receipt className="h-3.5 w-3.5" /> Bill Now
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </div>
      )}

      {tab === 'kds' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {activeKdsOrders.length === 0 ? (
            <Card className="col-span-full">
              <CardContent className="p-10 text-center text-sm text-slate-500">
                Kitchen queue is clear!
              </CardContent>
            </Card>
          ) : (
            activeKdsOrders.map((o) => (
              <Card key={o.id} className="border-amber-200/80">
                <CardHeader className="pb-2 flex flex-row items-center justify-between">
                  <div>
                    <CardTitle className="text-base">{o.order_number}</CardTitle>
                    <p className="text-xs text-slate-500">
                      {o.table?.table_number ? `Table ${o.table.table_number}` : o.order_type}
                    </p>
                  </div>
                  <Badge variant="amber">{o.status}</Badge>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="space-y-1 text-xs border-y border-slate-100 py-2">
                    {(o.items ?? []).map((it) => (
                      <div key={it.id} className="flex justify-between">
                        <span className="font-medium">
                          {it.quantity}× {it.item_name}
                        </span>
                        <span className="text-slate-400">{it.kitchen_status}</span>
                      </div>
                    ))}
                  </div>
                  <div className="flex gap-2">
                    {o.status === 'pending' && (
                      <Button
                        size="sm"
                        className="flex-1"
                        onClick={() =>
                          postCafe(
                            { action: 'update_order_status', orderId: o.id, status: 'preparing' },
                            'Order moved to Preparing'
                          )
                        }
                      >
                        Start Cooking
                      </Button>
                    )}
                    {o.status === 'preparing' && (
                      <Button
                        size="sm"
                        className="flex-1"
                        onClick={() =>
                          postCafe(
                            { action: 'update_order_status', orderId: o.id, status: 'ready' },
                            'Order Ready to Serve'
                          )
                        }
                      >
                        Mark Ready
                      </Button>
                    )}
                    {o.status === 'ready' && (
                      <Button
                        size="sm"
                        variant="secondary"
                        className="flex-1"
                        onClick={() =>
                          postCafe(
                            { action: 'update_order_status', orderId: o.id, status: 'served' },
                            'Order Served'
                          )
                        }
                      >
                        Mark Served
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </div>
      )}

      {tab === 'recipes' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {recipeAnalytics.length === 0 ? (
            <Card className="col-span-full">
              <CardContent className="p-10 text-center text-sm text-slate-500">
                Create a recipe to automatically compute Food Cost %, Dish Margin, and AI Menu Recommendations.
              </CardContent>
            </Card>
          ) : (
            recipeAnalytics.map((r) => (
              <Card key={r.id}>
                <CardHeader className="pb-2 flex flex-row items-center justify-between">
                  <CardTitle>{r.product?.name ?? 'Menu Item'}</CardTitle>
                  <Badge variant={r.foodCostPct <= 35 ? 'emerald' : 'rose'}>
                    Food Cost {r.foodCostPct}%
                  </Badge>
                </CardHeader>
                <CardContent className="space-y-2 text-xs">
                  <div className="grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-3">
                    <div>
                      <p className="text-slate-500">Menu Price</p>
                      <p className="font-bold text-slate-900">{formatINR(r.sellingPaise)}</p>
                    </div>
                    <div>
                      <p className="text-slate-500">Food Cost</p>
                      <p className="font-bold text-amber-700">{formatINR(r.foodCostPaise)}</p>
                    </div>
                    <div>
                      <p className="text-slate-500">Dish Profit</p>
                      <p className="font-bold text-emerald-700">{formatINR(r.marginPaise)}</p>
                    </div>
                  </div>
                  <div className="flex items-start gap-2 text-slate-700 pt-1">
                    <Sparkles className="h-3.5 w-3.5 text-emerald-600 shrink-0 mt-0.5" />
                    <span>{r.recommendation}</span>
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </div>
      )}

      {/* Add Table Modal */}
      <Modal open={tableModal} onClose={() => setTableModal(false)} title="Add Dining Table">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const ok = await postCafe(
              {
                action: 'create_table',
                tableNumber,
                capacity: Number(capacity || 4),
              },
              `Table ${tableNumber} added`
            );
            if (ok) {
              setTableModal(false);
              setTableNumber('');
            }
          }}
          className="space-y-4"
        >
          <div>
            <Label>Table Number / Name *</Label>
            <Input required value={tableNumber} onChange={(e) => setTableNumber(e.target.value)} placeholder="T-1" />
          </div>
          <div>
            <Label>Capacity (Seats)</Label>
            <Input type="number" min="1" value={capacity} onChange={(e) => setCapacity(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setTableModal(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              Save Table
            </Button>
          </div>
        </form>
      </Modal>

      {/* New KOT Order Modal */}
      <Modal open={orderModal} onClose={() => setOrderModal(false)} title="Create Kitchen Order (KOT)">
        <div className="space-y-4">
          <div>
            <Label>Select Table</Label>
            <Select value={orderTableId} onChange={(e) => setOrderTableId(e.target.value)}>
              <option value="">Takeaway / Counter</option>
              {tables.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.table_number} ({t.status})
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label>Add Menu Items</Label>
            <div className="grid grid-cols-2 gap-2 max-h-48 overflow-y-auto">
              {products.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() =>
                    setOrderCart((prev) => {
                      const idx = prev.findIndex((x) => x.productId === p.id);
                      if (idx >= 0) {
                        const next = [...prev];
                        next[idx] = { ...next[idx], quantity: next[idx].quantity + 1 };
                        return next;
                      }
                      return [
                        ...prev,
                        {
                          productId: p.id,
                          itemName: p.name,
                          quantity: 1,
                          unitPricePaise: p.selling_price_paise,
                        },
                      ];
                    })
                  }
                  className="rounded-xl border border-slate-200 p-2 text-left text-xs hover:border-emerald-500 cursor-pointer"
                >
                  <p className="font-semibold truncate">{p.name}</p>
                  <p className="text-emerald-700">{formatINR(p.selling_price_paise)}</p>
                </button>
              ))}
            </div>
          </div>

          {orderCart.length > 0 && (
            <div className="rounded-xl bg-slate-50 p-3 text-xs space-y-1">
              {orderCart.map((c) => (
                <div key={c.productId} className="flex justify-between">
                  <span>
                    {c.quantity}× {c.itemName}
                  </span>
                  <span className="font-semibold">
                    {formatINR(c.quantity * c.unitPricePaise)}
                  </span>
                </div>
              ))}
            </div>
          )}

          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setOrderModal(false)}>
              Cancel
            </Button>
            <Button
              disabled={saving || orderCart.length === 0}
              onClick={async () => {
                const ok = await postCafe(
                  {
                    action: 'create_order',
                    tableId: orderTableId || null,
                    orderType: orderTableId ? 'dine_in' : 'takeaway',
                    items: orderCart,
                  },
                  'KOT sent to Kitchen Display'
                );
                if (ok) {
                  setOrderModal(false);
                  setOrderCart([]);
                }
              }}
            >
              Send to Kitchen
            </Button>
          </div>
        </div>
      </Modal>

      {/* Add Recipe Modal */}
      <Modal open={recipeModal} onClose={() => setRecipeModal(false)} title="Map Dish Recipe & Food Cost">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const ok = await postCafe(
              {
                action: 'upsert_recipe',
                productId: dishId,
                yieldServings: 1,
                ingredients: [
                  {
                    ingredientProductId: ingId,
                    quantityPerServing: Number(ingQty || 0.1),
                    unit: ingUnit,
                  },
                ],
              },
              'Recipe & food cost saved'
            );
            if (ok) setRecipeModal(false);
          }}
          className="space-y-4"
        >
          <div>
            <Label>Menu Dish</Label>
            <Select value={dishId} onChange={(e) => setDishId(e.target.value)}>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({formatINR(p.selling_price_paise)})
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label>Primary Ingredient</Label>
            <Select value={ingId} onChange={(e) => setIngId(e.target.value)}>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} (Cost {formatINR(p.cost_price_paise)})
                </option>
              ))}
            </Select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Qty per Serving</Label>
              <Input
                type="number"
                step="0.001"
                value={ingQty}
                onChange={(e) => setIngQty(e.target.value)}
              />
            </div>
            <div>
              <Label>Unit</Label>
              <Input value={ingUnit} onChange={(e) => setIngUnit(e.target.value)} />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setRecipeModal(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              Save Recipe
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

import { randomUUID } from 'node:crypto';
import type { SupabaseClient } from '@supabase/supabase-js';
import { calculateInvoiceTotals, calculateLineItemTotals } from '@/lib/money';
import { hasBookingConflict } from '@/lib/hotel/conflicts';
import {
  LOCAL_OPEN_USER,
  loadLocalDb,
  saveLocalDb,
  type LocalDbSchema,
  type LocalRow,
  type LocalTableName,
} from '@/lib/local-db/store';
import type { ModuleKey } from '@/types/database';

type QueryResult<T = LocalRow | LocalRow[] | null> = {
  data: T;
  count?: number | null;
  error: { message: string } | null;
};

type FilterFn = (row: LocalRow) => boolean;

interface RelationDef {
  targetTable: LocalTableName;
  type: 'one' | 'many';
  localKey: string;
  foreignKey: string;
}

const RELATION_MAP: Partial<Record<LocalTableName, Record<string, RelationDef>>> = {
  business_members: {
    businesses: { targetTable: 'businesses', type: 'one', localKey: 'business_id', foreignKey: 'id' },
  },
  products: {
    category: { targetTable: 'product_categories', type: 'one', localKey: 'category_id', foreignKey: 'id' },
    supplier: { targetTable: 'suppliers', type: 'one', localKey: 'supplier_id', foreignKey: 'id' },
  },
  inventory_movements: {
    product: { targetTable: 'products', type: 'one', localKey: 'product_id', foreignKey: 'id' },
  },
  invoices: {
    customer: { targetTable: 'customers', type: 'one', localKey: 'customer_id', foreignKey: 'id' },
    items: { targetTable: 'invoice_items', type: 'many', localKey: 'id', foreignKey: 'invoice_id' },
  },
  supplier_invoices: {
    supplier: { targetTable: 'suppliers', type: 'one', localKey: 'supplier_id', foreignKey: 'id' },
  },
  bookings: {
    room: { targetTable: 'rooms', type: 'one', localKey: 'room_id', foreignKey: 'id' },
  },
  housekeeping: {
    room: { targetTable: 'rooms', type: 'one', localKey: 'room_id', foreignKey: 'id' },
  },
  restaurant_orders: {
    table: { targetTable: 'restaurant_tables', type: 'one', localKey: 'table_id', foreignKey: 'id' },
    items: {
      targetTable: 'restaurant_order_items',
      type: 'many',
      localKey: 'id',
      foreignKey: 'order_id',
    },
  },
  recipes: {
    product: { targetTable: 'products', type: 'one', localKey: 'product_id', foreignKey: 'id' },
    ingredients: {
      targetTable: 'recipe_ingredients',
      type: 'many',
      localKey: 'id',
      foreignKey: 'recipe_id',
    },
  },
  recipe_ingredients: {
    ingredient: {
      targetTable: 'products',
      type: 'one',
      localKey: 'ingredient_product_id',
      foreignKey: 'id',
    },
  },
};

function getTableDefaults(table: LocalTableName): Record<string, unknown> {
  const today = new Date().toISOString().slice(0, 10);
  const now = new Date().toISOString();
  switch (table) {
    case 'products':
      return {
        category_id: null,
        supplier_id: null,
        sku: '',
        unit: 'pcs',
        cost_price_paise: 0,
        selling_price_paise: 0,
        gst_rate_bps: 0,
        stock_quantity: 0,
        min_stock: 5,
        image_url: '',
        is_service: false,
        is_active: true,
      };
    case 'customers':
      return { phone: '', email: '', address: '', gstin: '', notes: '' };
    case 'suppliers':
      return { contact_name: '', phone: '', email: '', gstin: '', address: '', lead_time_days: 3, notes: '' };
    case 'product_categories':
      return { description: '' };
    case 'invoices':
      return {
        customer_id: null,
        source_module: 'core',
        status: 'paid',
        subtotal_paise: 0,
        discount_paise: 0,
        tax_paise: 0,
        total_paise: 0,
        paid_paise: 0,
        balance_paise: 0,
        issued_at: now,
        due_date: null,
        notes: '',
      };
    case 'expenses':
      return { payment_method: 'cash', description: '', vendor_name: '', expense_date: today };
    case 'supplier_invoices':
      return {
        subtotal_paise: 0,
        tax_paise: 0,
        paid_paise: 0,
        balance_paise: 0,
        status: 'unpaid',
        notes: '',
        raw_extracted_json: null,
        verified_at: null,
      };
    case 'rooms':
      return { room_type: 'Standard', floor: '1', max_guests: 2, status: 'available', amenities: '' };
    case 'bookings':
      return {
        customer_id: null,
        invoice_id: null,
        guest_phone: '',
        guests_count: 1,
        status: 'reserved',
        total_paise: 0,
        notes: '',
      };
    case 'housekeeping':
      return {
        status: 'pending',
        priority: 'normal',
        assigned_to: '',
        notes: '',
        scheduled_for: today,
        completed_at: null,
      };
    case 'restaurant_tables':
      return { capacity: 4, area: 'Main Floor', status: 'available' };
    case 'restaurant_orders':
      return {
        table_id: null,
        customer_id: null,
        invoice_id: null,
        order_type: 'dine_in',
        status: 'pending',
        total_paise: 0,
        notes: '',
      };
    case 'restaurant_order_items':
      return { product_id: null, kitchen_status: 'queued', notes: '' };
    case 'recipes':
      return { yield_servings: 1, prep_notes: '' };
    case 'ai_recommendations':
      return { payload_json: {}, status: 'pending', acted_by: null, acted_at: null };
    case 'ai_usage_logs':
      return { prompt_tokens: 0, completion_tokens: 0, status: 'success', error_message: '' };
    default:
      return {};
  }
}

function splitTopLevelCommas(input: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let current = '';
  for (const ch of input) {
    if (ch === '(') depth += 1;
    else if (ch === ')') depth = Math.max(0, depth - 1);
    if (ch === ',' && depth === 0) {
      if (current.trim()) parts.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  if (current.trim()) parts.push(current.trim());
  return parts;
}

function hydrateRow(
  table: LocalTableName,
  row: LocalRow,
  selectClause: string,
  db: LocalDbSchema
): LocalRow {
  const tokens = splitTopLevelCommas(selectClause || '*');
  const includeAll = tokens.includes('*');
  const out: Record<string, unknown> = includeAll ? { ...row } : {};
  const tableRels = RELATION_MAP[table] ?? {};

  for (const token of tokens) {
    if (token === '*') continue;
    const parenIdx = token.indexOf('(');
    if (parenIdx === -1) {
      out[token] = row[token];
      continue;
    }

    const prefix = token.slice(0, parenIdx).trim();
    const inner = token.slice(parenIdx + 1, token.lastIndexOf(')')).trim();
    const colonIdx = prefix.indexOf(':');
    const alias = colonIdx >= 0 ? prefix.slice(0, colonIdx).trim() : prefix;
    const targetHint = colonIdx >= 0 ? prefix.slice(colonIdx + 1).trim() : prefix;

    const rel = tableRels[alias] ?? tableRels[targetHint];
    if (!rel) continue;

    const targetRows = db[rel.targetTable];
    const localVal = row[rel.localKey];
    if (rel.type === 'one') {
      const match = localVal
        ? targetRows.find((r) => r[rel.foreignKey] === localVal)
        : undefined;
      out[alias] = match ? hydrateRow(rel.targetTable, match, inner, db) : null;
    } else {
      const matches = targetRows
        .filter((r) => r[rel.foreignKey] === localVal)
        .map((m) => hydrateRow(rel.targetTable, m, inner, db));
      out[alias] = matches;
    }
  }

  return out as LocalRow;
}

function compareValues(a: unknown, b: unknown): number {
  if (a === b) return 0;
  if (a === null || a === undefined) return -1;
  if (b === null || b === undefined) return 1;
  if (typeof a === 'number' && typeof b === 'number') return a - b;
  return String(a).localeCompare(String(b));
}

function buildIlikeRegex(pattern: string): RegExp {
  const escaped = pattern
    .replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    .replace(/%/g, '.*')
    .replace(/_/g, '.');
  return new RegExp(`^${escaped}$`, 'i');
}

type QueryData = LocalRow | LocalRow[] | null;

class LocalQueryBuilder implements PromiseLike<QueryResult<QueryData>> {
  private op: 'select' | 'insert' | 'update' | 'upsert' | 'delete' = 'select';
  private selectClause = '*';
  private countMode: 'exact' | null = null;
  private headOnly = false;
  private payload: unknown = null;
  private conflictCols: string[] = [];
  private filters: FilterFn[] = [];
  private orderBy: { col: string; ascending: boolean } | null = null;
  private limitCount: number | null = null;
  private returnMode: 'many' | 'single' | 'maybeSingle' = 'many';

  constructor(private readonly table: LocalTableName) {}

  select(columns = '*', options?: { count?: 'exact'; head?: boolean }) {
    this.selectClause = columns;
    if (options?.count) this.countMode = options.count;
    if (options?.head) this.headOnly = true;
    return this;
  }

  insert(rows: Record<string, unknown> | Array<Record<string, unknown>>) {
    this.op = 'insert';
    this.payload = rows;
    return this;
  }

  update(patch: Record<string, unknown>) {
    this.op = 'update';
    this.payload = patch;
    return this;
  }

  upsert(
    rows: Record<string, unknown> | Array<Record<string, unknown>>,
    options?: { onConflict?: string }
  ) {
    this.op = 'upsert';
    this.payload = rows;
    this.conflictCols = options?.onConflict
      ? options.onConflict.split(',').map((s) => s.trim()).filter(Boolean)
      : ['id'];
    return this;
  }

  delete() {
    this.op = 'delete';
    return this;
  }

  eq(col: string, val: unknown) {
    this.filters.push((r) => r[col] === val);
    return this;
  }

  neq(col: string, val: unknown) {
    this.filters.push((r) => r[col] !== val);
    return this;
  }

  in(col: string, vals: unknown[]) {
    this.filters.push((r) => vals.includes(r[col]));
    return this;
  }

  gte(col: string, val: unknown) {
    this.filters.push((r) => compareValues(r[col], val) >= 0);
    return this;
  }

  lte(col: string, val: unknown) {
    this.filters.push((r) => compareValues(r[col], val) <= 0);
    return this;
  }

  gt(col: string, val: unknown) {
    this.filters.push((r) => compareValues(r[col], val) > 0);
    return this;
  }

  lt(col: string, val: unknown) {
    this.filters.push((r) => compareValues(r[col], val) < 0);
    return this;
  }

  ilike(col: string, pattern: string) {
    const regex = buildIlikeRegex(pattern);
    this.filters.push((r) => regex.test(String(r[col] ?? '')));
    return this;
  }

  order(col: string, options?: { ascending?: boolean }) {
    this.orderBy = { col, ascending: options?.ascending ?? true };
    return this;
  }

  limit(n: number) {
    this.limitCount = n;
    return this;
  }

  single() {
    this.returnMode = 'single';
    return this;
  }

  maybeSingle() {
    this.returnMode = 'maybeSingle';
    return this;
  }

  private execute(): QueryResult<QueryData> {
    const db = loadLocalDb();
    const now = new Date().toISOString();
    const defaults = getTableDefaults(this.table);
    let rows: LocalRow[] = [];

    if (this.op === 'select') {
      rows = db[this.table].filter((r) => this.filters.every((f) => f(r)));
      if (this.orderBy) {
        const { col, ascending } = this.orderBy;
        rows = [...rows].sort((a, b) => {
          const cmp = compareValues(a[col], b[col]);
          return ascending ? cmp : -cmp;
        });
      }
      const totalCount = rows.length;
      if (this.limitCount !== null) {
        rows = rows.slice(0, this.limitCount);
      }

      if (this.headOnly) {
        return { data: null, count: totalCount, error: null };
      }

      const hydrated = rows.map((r) => hydrateRow(this.table, r, this.selectClause, db));
      return this.formatResult(hydrated, totalCount);
    }

    if (this.op === 'insert') {
      const items = Array.isArray(this.payload) ? this.payload : [this.payload];
      const inserted = items.map((item) => {
        const rec = item as Record<string, unknown>;
        const row: LocalRow = {
          ...defaults,
          ...rec,
          id: (rec.id as string) || randomUUID(),
          created_at: (rec.created_at as string) || now,
          updated_at: (rec.updated_at as string) || now,
        };
        db[this.table].push(row);
        return row;
      });
      saveLocalDb(db);
      const hydrated = inserted.map((r) => hydrateRow(this.table, r, this.selectClause, db));
      return this.formatResult(hydrated, hydrated.length);
    }

    if (this.op === 'update') {
      const patch = this.payload as Record<string, unknown>;
      const updated: LocalRow[] = [];
      db[this.table] = db[this.table].map((row) => {
        if (!this.filters.every((f) => f(row))) return row;
        const nextRow: LocalRow = { ...row, ...patch, updated_at: (patch.updated_at as string) || now };
        updated.push(nextRow);
        return nextRow;
      });
      saveLocalDb(db);
      const hydrated = updated.map((r) => hydrateRow(this.table, r, this.selectClause, db));
      return this.formatResult(hydrated, hydrated.length);
    }

    if (this.op === 'upsert') {
      const items = Array.isArray(this.payload) ? this.payload : [this.payload];
      const resultRows: LocalRow[] = [];
      for (const raw of items) {
        const rec = raw as Record<string, unknown>;
        const matchIdx = db[this.table].findIndex((existing) =>
          this.conflictCols.every((c) => existing[c] === rec[c])
        );
        if (matchIdx >= 0) {
          const merged: LocalRow = {
            ...db[this.table][matchIdx],
            ...rec,
            updated_at: (rec.updated_at as string) || now,
          };
          db[this.table][matchIdx] = merged;
          resultRows.push(merged);
        } else {
          const inserted: LocalRow = {
            ...defaults,
            ...rec,
            id: (rec.id as string) || randomUUID(),
            created_at: (rec.created_at as string) || now,
            updated_at: (rec.updated_at as string) || now,
          };
          db[this.table].push(inserted);
          resultRows.push(inserted);
        }
      }
      saveLocalDb(db);
      const hydrated = resultRows.map((r) => hydrateRow(this.table, r, this.selectClause, db));
      return this.formatResult(hydrated, hydrated.length);
    }

    if (this.op === 'delete') {
      const removed: LocalRow[] = [];
      db[this.table] = db[this.table].filter((row) => {
        const matches = this.filters.every((f) => f(row));
        if (matches) removed.push(row);
        return !matches;
      });
      saveLocalDb(db);
      return this.formatResult(removed, removed.length);
    }

    return { data: [], error: null };
  }

  private formatResult(rows: LocalRow[], totalCount: number): QueryResult<QueryData> {
    if (this.returnMode === 'single') {
      if (rows.length === 0) {
        return { data: null, count: this.countMode ? totalCount : null, error: { message: 'Record not found' } };
      }
      return { data: rows[0], count: this.countMode ? totalCount : null, error: null };
    }
    if (this.returnMode === 'maybeSingle') {
      return { data: rows[0] ?? null, count: this.countMode ? totalCount : null, error: null };
    }
    return { data: rows, count: this.countMode ? totalCount : null, error: null };
  }

  then<TResult1 = QueryResult<QueryData>, TResult2 = never>(
    onfulfilled?: ((value: QueryResult<QueryData>) => TResult1 | PromiseLike<TResult1>) | null,
    onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null
  ): Promise<TResult1 | TResult2> {
    try {
      const res = this.execute();
      return Promise.resolve(res).then(onfulfilled ?? undefined, onrejected ?? undefined);
    } catch (err) {
      if (onrejected) return Promise.reject(err).then(undefined, onrejected);
      return Promise.reject(err);
    }
  }
}

function runLocalRpc(fnName: string, params: Record<string, unknown>): QueryResult<unknown> {
  const db = loadLocalDb();
  const now = new Date().toISOString();
  const userId = LOCAL_OPEN_USER.id;

  if (fnName === 'create_business_with_onboarding') {
    const businessId = randomUUID();
    const modules = (Array.isArray(params.p_modules) ? params.p_modules : ['retail', 'intelligence']) as ModuleKey[];
    db.businesses.push({
      id: businessId,
      owner_id: userId,
      name: String(params.p_name ?? 'My Business'),
      business_type: String(params.p_business_type ?? 'retail'),
      owner_name: String(params.p_owner_name ?? 'Owner'),
      email: String(params.p_email ?? LOCAL_OPEN_USER.email),
      phone: String(params.p_phone ?? ''),
      address: String(params.p_address ?? ''),
      state: String(params.p_state ?? ''),
      gstin: String(params.p_gstin ?? ''),
      currency: String(params.p_currency ?? 'INR'),
      is_demo: Boolean(params.p_is_demo),
      created_at: now,
      updated_at: now,
    });
    db.business_members.push({
      id: randomUUID(),
      business_id: businessId,
      user_id: userId,
      role: 'owner',
      created_at: now,
    });
    db.business_settings.push({
      id: randomUUID(),
      business_id: businessId,
      invoice_prefix: 'INV',
      next_invoice_number: 1001,
      gst_enabled: true,
      default_gst_bps: 1800,
      low_stock_default_min: 5,
      daily_ai_limit: 100,
      created_at: now,
      updated_at: now,
    });
    for (const mod of modules) {
      db.enabled_modules.push({
        id: randomUUID(),
        business_id: businessId,
        module_key: mod,
        enabled: true,
        created_at: now,
        updated_at: now,
      });
    }
    saveLocalDb(db);
    return { data: businessId, error: null };
  }

  if (fnName === 'create_invoice_atomic') {
    const businessId = String(params.p_business_id);
    const rawItems = (Array.isArray(params.p_items) ? params.p_items : []) as Array<{
      product_id?: string | null;
      description?: string;
      quantity: number;
      unit_price_paise: number;
      gst_rate_bps?: number;
      discount_paise?: number;
    }>;

    if (rawItems.length === 0) {
      return { data: null, error: { message: 'Invoice must contain at least one item' } };
    }

    const settings = db.business_settings.find((s) => s.business_id === businessId);
    const prefix = String(settings?.invoice_prefix ?? 'INV');
    const nextNum = Number(settings?.next_invoice_number ?? 1001);
    const invoiceNumber = `${prefix}-${nextNum}`;

    // Validate stock first
    const lineInputs = rawItems.map((item) => {
      const qty = Number(item.quantity);
      if (qty <= 0) throw new Error('Item quantity must be positive');
      let costPricePaise = 0;
      let description = item.description || 'Item';
      if (item.product_id) {
        const prod = db.products.find(
          (p) => p.id === item.product_id && p.business_id === businessId
        );
        if (!prod) throw new Error('Product not found in this business');
        if (!prod.is_service && Number(prod.stock_quantity) < qty) {
          throw new Error(
            `Insufficient stock for "${String(prod.name)}": available ${String(prod.stock_quantity)}, requested ${qty}`
          );
        }
        costPricePaise = Number(prod.cost_price_paise ?? 0);
        description = item.description || String(prod.name);
      }
      return {
        product_id: item.product_id ?? null,
        description,
        quantity: qty,
        unitPricePaise: Number(item.unit_price_paise),
        costPricePaise,
        gstRateBps: Number(item.gst_rate_bps ?? 0),
        discountPaise: Number(item.discount_paise ?? 0),
      };
    });

    const discountPaise = Math.max(0, Number(params.p_discount_paise ?? 0));
    const totals = calculateInvoiceTotals(
      lineInputs,
      discountPaise,
      Math.max(0, Number(params.p_paid_paise ?? 0))
    );

    if (settings) {
      settings.next_invoice_number = nextNum + 1;
      settings.updated_at = now;
    }

    const invoiceId = randomUUID();
    db.invoices.push({
      id: invoiceId,
      business_id: businessId,
      customer_id: (params.p_customer_id as string | null) ?? null,
      invoice_number: invoiceNumber,
      source_module: String(params.p_source_module ?? 'core'),
      status: totals.status,
      subtotal_paise: totals.subtotalPaise,
      discount_paise: discountPaise,
      tax_paise: totals.taxPaise,
      total_paise: totals.totalPaise,
      paid_paise: totals.paidPaise,
      balance_paise: totals.balancePaise,
      issued_at: now,
      due_date: (params.p_due_date as string | null) ?? null,
      notes: String(params.p_notes ?? ''),
      created_by: userId,
      created_at: now,
      updated_at: now,
    });

    for (const li of lineInputs) {
      const calc = calculateLineItemTotals(li);
      db.invoice_items.push({
        id: randomUUID(),
        business_id: businessId,
        invoice_id: invoiceId,
        product_id: li.product_id,
        description: li.description,
        quantity: li.quantity,
        unit_price_paise: li.unitPricePaise,
        cost_price_paise: li.costPricePaise,
        gst_rate_bps: li.gstRateBps,
        tax_paise: calc.taxPaise,
        discount_paise: li.discountPaise,
        line_total_paise: calc.lineTotalPaise,
        created_at: now,
      });

      if (li.product_id) {
        const prod = db.products.find((p) => p.id === li.product_id);
        if (prod && !prod.is_service) {
          const nextStock = Number((Number(prod.stock_quantity) - li.quantity).toFixed(3));
          prod.stock_quantity = nextStock;
          prod.updated_at = now;
          db.inventory_movements.push({
            id: randomUUID(),
            business_id: businessId,
            product_id: prod.id,
            movement_type: 'sale',
            quantity_delta: -li.quantity,
            balance_after: nextStock,
            reference_type: 'invoice',
            reference_id: invoiceId,
            reason: `Invoice ${invoiceNumber}`,
            created_by: userId,
            created_at: now,
          });
        }
      }
    }

    if (totals.paidPaise > 0) {
      db.payments.push({
        id: randomUUID(),
        business_id: businessId,
        invoice_id: invoiceId,
        customer_id: (params.p_customer_id as string | null) ?? null,
        amount_paise: totals.paidPaise,
        method: String(params.p_payment_method ?? 'cash'),
        reference: '',
        paid_at: now,
        notes: `Initial payment for ${invoiceNumber}`,
        created_by: userId,
        created_at: now,
      });
    }

    saveLocalDb(db);
    return {
      data: {
        invoice_id: invoiceId,
        invoice_number: invoiceNumber,
        total_paise: totals.totalPaise,
        paid_paise: totals.paidPaise,
        balance_paise: totals.balancePaise,
        status: totals.status,
      },
      error: null,
    };
  }

  if (fnName === 'record_invoice_payment_atomic') {
    const businessId = String(params.p_business_id);
    const invoiceId = String(params.p_invoice_id);
    const amountPaise = Number(params.p_amount_paise);
    const inv = db.invoices.find((i) => i.id === invoiceId && i.business_id === businessId);
    if (!inv) return { data: null, error: { message: 'Invoice not found' } };
    if (inv.status === 'cancelled') {
      return { data: null, error: { message: 'Cannot record payment on a cancelled invoice' } };
    }
    if (amountPaise <= 0 || amountPaise > Number(inv.balance_paise)) {
      return { data: null, error: { message: 'Payment exceeds outstanding balance' } };
    }

    const nextPaid = Number(inv.paid_paise) + amountPaise;
    const nextBalance = Number(inv.total_paise) - nextPaid;
    const nextStatus = nextBalance === 0 ? 'paid' : 'partial';

    db.payments.push({
      id: randomUUID(),
      business_id: businessId,
      invoice_id: invoiceId,
      customer_id: inv.customer_id ?? null,
      amount_paise: amountPaise,
      method: String(params.p_method ?? 'upi'),
      reference: String(params.p_reference ?? ''),
      paid_at: now,
      notes: String(params.p_notes ?? ''),
      created_by: userId,
      created_at: now,
    });

    inv.paid_paise = nextPaid;
    inv.balance_paise = nextBalance;
    inv.status = nextStatus;
    inv.updated_at = now;
    saveLocalDb(db);

    return {
      data: {
        invoice_id: invoiceId,
        paid_paise: nextPaid,
        balance_paise: nextBalance,
        status: nextStatus,
      },
      error: null,
    };
  }

  if (fnName === 'create_booking_atomic') {
    const businessId = String(params.p_business_id);
    const roomId = String(params.p_room_id);
    const checkInDate = String(params.p_check_in_date);
    const checkOutDate = String(params.p_check_out_date);
    if (checkOutDate <= checkInDate) {
      return { data: null, error: { message: 'Check-out date must be after check-in date' } };
    }

    const room = db.rooms.find((r) => r.id === roomId && r.business_id === businessId);
    if (!room) return { data: null, error: { message: 'Room not found' } };

    const existing = db.bookings
      .filter((b) => b.business_id === businessId)
      .map((b) => ({
        room_id: String(b.room_id),
        check_in_date: String(b.check_in_date),
        check_out_date: String(b.check_out_date),
        status: String(b.status),
      }));

    if (hasBookingConflict(existing, { roomId, checkInDate, checkOutDate })) {
      return {
        data: null,
        error: { message: `Room ${String(room.room_number)} is already booked for overlapping dates` },
      };
    }

    const nights = Math.max(
      1,
      Math.round((Date.parse(checkOutDate) - Date.parse(checkInDate)) / 86_400_000)
    );
    const bookingId = randomUUID();
    db.bookings.push({
      id: bookingId,
      business_id: businessId,
      room_id: roomId,
      customer_id: (params.p_customer_id as string | null) ?? null,
      invoice_id: null,
      guest_name: String(params.p_guest_name),
      guest_phone: String(params.p_guest_phone ?? ''),
      check_in_date: checkInDate,
      check_out_date: checkOutDate,
      guests_count: Math.max(1, Number(params.p_guests_count ?? 1)),
      status: 'reserved',
      total_paise: nights * Number(room.rate_per_night_paise),
      notes: String(params.p_notes ?? ''),
      created_by: userId,
      created_at: now,
      updated_at: now,
    });
    saveLocalDb(db);
    return { data: bookingId, error: null };
  }

  if (fnName === 'record_supplier_payment_atomic') {
    const businessId = String(params.p_business_id);
    const siId = String(params.p_supplier_invoice_id);
    const amountPaise = Number(params.p_amount_paise);
    const si = db.supplier_invoices.find((i) => i.id === siId && i.business_id === businessId);
    if (!si) return { data: null, error: { message: 'Supplier invoice not found' } };
    if (amountPaise <= 0 || amountPaise > Number(si.balance_paise)) {
      return { data: null, error: { message: 'Payment exceeds outstanding supplier balance' } };
    }

    const nextPaid = Number(si.paid_paise) + amountPaise;
    const nextBalance = Number(si.total_paise) - nextPaid;
    const nextStatus = nextBalance === 0 ? 'paid' : 'partial';

    db.supplier_payments.push({
      id: randomUUID(),
      business_id: businessId,
      supplier_invoice_id: siId,
      supplier_id: si.supplier_id,
      amount_paise: amountPaise,
      method: String(params.p_method ?? 'bank_transfer'),
      reference: String(params.p_reference ?? ''),
      paid_at: now,
      notes: String(params.p_notes ?? ''),
      created_by: userId,
      created_at: now,
    });

    si.paid_paise = nextPaid;
    si.balance_paise = nextBalance;
    si.status = nextStatus;
    si.updated_at = now;
    saveLocalDb(db);

    return {
      data: {
        supplier_invoice_id: siId,
        paid_paise: nextPaid,
        balance_paise: nextBalance,
        status: nextStatus,
      },
      error: null,
    };
  }

  return { data: null, error: { message: `Unknown RPC: ${fnName}` } };
}

export function createLocalSupabaseClient(): SupabaseClient {
  return {
    auth: {
      async getUser() {
        return { data: { user: LOCAL_OPEN_USER }, error: null };
      },
      async signOut() {
        return { error: null };
      },
      async exchangeCodeForSession() {
        return { error: null };
      },
    },
    from(table: LocalTableName) {
      return new LocalQueryBuilder(table);
    },
    async rpc(fnName: string, params: Record<string, unknown> = {}) {
      try {
        return runLocalRpc(fnName, params);
      } catch (err) {
        return {
          data: null,
          error: { message: err instanceof Error ? err.message : 'RPC execution failed' },
        };
      }
    },
  } as unknown as SupabaseClient;
}

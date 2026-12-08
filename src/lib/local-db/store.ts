import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import type { ModuleKey } from '@/types/database';

export const LOCAL_OPEN_USER = {
  id: '00000000-0000-4000-8000-000000000001',
  email: 'workspace@bizos.local',
};

export const LOCAL_DEFAULT_BUSINESS_ID = '11111111-1111-4111-8111-111111111111';

export type LocalRow = Record<string, unknown> & { id: string };

export interface LocalDbSchema {
  profiles: LocalRow[];
  businesses: LocalRow[];
  business_members: LocalRow[];
  business_settings: LocalRow[];
  enabled_modules: LocalRow[];
  product_categories: LocalRow[];
  suppliers: LocalRow[];
  products: LocalRow[];
  customers: LocalRow[];
  invoices: LocalRow[];
  invoice_items: LocalRow[];
  payments: LocalRow[];
  expenses: LocalRow[];
  inventory_movements: LocalRow[];
  supplier_invoices: LocalRow[];
  supplier_payments: LocalRow[];
  rooms: LocalRow[];
  bookings: LocalRow[];
  housekeeping: LocalRow[];
  restaurant_tables: LocalRow[];
  restaurant_orders: LocalRow[];
  restaurant_order_items: LocalRow[];
  recipes: LocalRow[];
  recipe_ingredients: LocalRow[];
  ai_reports: LocalRow[];
  ai_recommendations: LocalRow[];
  ai_usage_logs: LocalRow[];
}

export type LocalTableName = keyof LocalDbSchema;

const ALL_TABLES: LocalTableName[] = [
  'profiles',
  'businesses',
  'business_members',
  'business_settings',
  'enabled_modules',
  'product_categories',
  'suppliers',
  'products',
  'customers',
  'invoices',
  'invoice_items',
  'payments',
  'expenses',
  'inventory_movements',
  'supplier_invoices',
  'supplier_payments',
  'rooms',
  'bookings',
  'housekeeping',
  'restaurant_tables',
  'restaurant_orders',
  'restaurant_order_items',
  'recipes',
  'recipe_ingredients',
  'ai_reports',
  'ai_recommendations',
  'ai_usage_logs',
];

function getDbFilePath(): string {
  if (process.env.BIZOS_LOCAL_DB_PATH) return process.env.BIZOS_LOCAL_DB_PATH;
  // Vercel serverless bundles are read-only outside os.tmpdir() (/tmp)
  if (process.env.VERCEL) return path.join(os.tmpdir(), 'bizos-local-db.json');
  return path.join(process.cwd(), '.bizos-local-db.json');
}

const globalForDb = globalThis as unknown as {
  __bizosMemoryFallback?: LocalDbSchema;
};

function isoDaysAgo(days: number): string {
  return new Date(Date.now() - days * 86_400_000).toISOString();
}

function dateDaysOffset(days: number): string {
  return new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);
}

export function createInitialLocalDb(): LocalDbSchema {
  const now = new Date().toISOString();
  const bizId = LOCAL_DEFAULT_BUSINESS_ID;
  const userId = LOCAL_OPEN_USER.id;

  const catEssentialsId = randomUUID();
  const catCafeId = randomUUID();
  const supMetroId = randomUUID();
  const supDairyId = randomUUID();

  const prodAttaId = randomUUID();
  const prodMaggiId = randomUUID();
  const prodCokeId = randomUUID();
  const prodCoffeeId = randomUUID();
  const prodMilkId = randomUUID();
  const prodKettleId = randomUUID();

  const custRohitId = randomUUID();
  const custSnehaId = randomUUID();
  const custAmanId = randomUUID();

  const inv1Id = randomUUID();
  const inv2Id = randomUUID();
  const inv3Id = randomUUID();
  const inv4Id = randomUUID();

  const supInv1Id = randomUUID();
  const room101Id = randomUUID();
  const room102Id = randomUUID();
  const room201Id = randomUUID();
  const table1Id = randomUUID();
  const table2Id = randomUUID();
  const order1Id = randomUUID();
  const recipeCoffeeId = randomUUID();

  const modules: ModuleKey[] = ['retail', 'hotel', 'cafe', 'supplier', 'intelligence'];

  return {
    profiles: [
      {
        id: userId,
        full_name: 'Open Workspace',
        email: LOCAL_OPEN_USER.email,
        phone: '+91 98765 43210',
        avatar_url: '',
        created_at: now,
        updated_at: now,
      },
    ],
    businesses: [
      {
        id: bizId,
        owner_id: userId,
        name: 'Shree Krishna Mart & Cafe',
        business_type: 'retail',
        owner_name: 'Rahul Sharma',
        email: 'hello@shreekrishnamart.in',
        phone: '+91 98765 43210',
        address: 'Shop 12, MG Road, Pune',
        state: 'Maharashtra',
        gstin: '27AAPFU0939F1ZV',
        currency: 'INR',
        is_demo: true,
        created_at: isoDaysAgo(30),
        updated_at: now,
      },
    ],
    business_members: [
      {
        id: randomUUID(),
        business_id: bizId,
        user_id: userId,
        role: 'owner',
        created_at: isoDaysAgo(30),
      },
    ],
    business_settings: [
      {
        id: randomUUID(),
        business_id: bizId,
        invoice_prefix: 'INV',
        next_invoice_number: 1005,
        gst_enabled: true,
        default_gst_bps: 1800,
        low_stock_default_min: 5,
        daily_ai_limit: 100,
        created_at: isoDaysAgo(30),
        updated_at: now,
      },
    ],
    enabled_modules: modules.map((module_key) => ({
      id: randomUUID(),
      business_id: bizId,
      module_key,
      enabled: true,
      created_at: isoDaysAgo(30),
      updated_at: now,
    })),
    product_categories: [
      {
        id: catEssentialsId,
        business_id: bizId,
        name: 'Daily Essentials',
        description: 'Staples & household groceries',
        created_at: isoDaysAgo(25),
      },
      {
        id: catCafeId,
        business_id: bizId,
        name: 'Beverages & Cafe',
        description: 'Drinks & cafe menu items',
        created_at: isoDaysAgo(25),
      },
    ],
    suppliers: [
      {
        id: supMetroId,
        business_id: bizId,
        name: 'Metro Wholesale Distributors',
        contact_name: 'Vikram Joshi',
        phone: '+91 98200 11223',
        email: 'orders@metrowholesale.in',
        gstin: '27AABCM1234A1Z5',
        address: 'Market Yard, Pune',
        lead_time_days: 3,
        notes: 'Primary FMCG supplier',
        created_at: isoDaysAgo(25),
        updated_at: now,
      },
      {
        id: supDairyId,
        business_id: bizId,
        name: 'Sahyadri Dairy & Agro',
        contact_name: 'Meera Kulkarni',
        phone: '+91 98230 99887',
        email: 'supply@sahyadridairy.in',
        gstin: '',
        address: 'Baramati Road, Pune',
        lead_time_days: 2,
        notes: 'Fresh dairy & coffee beans',
        created_at: isoDaysAgo(25),
        updated_at: now,
      },
    ],
    products: [
      {
        id: prodAttaId,
        business_id: bizId,
        category_id: catEssentialsId,
        supplier_id: supMetroId,
        name: 'Aashirvaad Atta 5kg',
        sku: 'SKU-ATTA-5K',
        unit: 'bag',
        cost_price_paise: 21000,
        selling_price_paise: 26500,
        gst_rate_bps: 500,
        stock_quantity: 28,
        min_stock: 8,
        image_url: '',
        is_service: false,
        is_active: true,
        created_at: isoDaysAgo(20),
        updated_at: now,
      },
      {
        id: prodMaggiId,
        business_id: bizId,
        category_id: catEssentialsId,
        supplier_id: supMetroId,
        name: 'Maggi Noodles 70g',
        sku: 'SKU-MAG-70',
        unit: 'pcs',
        cost_price_paise: 1100,
        selling_price_paise: 1400,
        gst_rate_bps: 1200,
        stock_quantity: 6,
        min_stock: 15,
        image_url: '',
        is_service: false,
        is_active: true,
        created_at: isoDaysAgo(20),
        updated_at: now,
      },
      {
        id: prodCokeId,
        business_id: bizId,
        category_id: catCafeId,
        supplier_id: supMetroId,
        name: 'Coca Cola 500ml',
        sku: 'SKU-COKE-500',
        unit: 'btl',
        cost_price_paise: 3000,
        selling_price_paise: 4000,
        gst_rate_bps: 2800,
        stock_quantity: 9,
        min_stock: 12,
        image_url: '',
        is_service: false,
        is_active: true,
        created_at: isoDaysAgo(20),
        updated_at: now,
      },
      {
        id: prodCoffeeId,
        business_id: bizId,
        category_id: catCafeId,
        supplier_id: supDairyId,
        name: 'Artisan Filter Coffee',
        sku: 'SKU-COF-CUP',
        unit: 'cup',
        cost_price_paise: 3500,
        selling_price_paise: 9000,
        gst_rate_bps: 500,
        stock_quantity: 45,
        min_stock: 10,
        image_url: '',
        is_service: false,
        is_active: true,
        created_at: isoDaysAgo(20),
        updated_at: now,
      },
      {
        id: prodMilkId,
        business_id: bizId,
        category_id: catCafeId,
        supplier_id: supDairyId,
        name: 'Fresh Milk 1L',
        sku: 'SKU-MILK-1L',
        unit: 'ltr',
        cost_price_paise: 5400,
        selling_price_paise: 6600,
        gst_rate_bps: 0,
        stock_quantity: 24,
        min_stock: 8,
        image_url: '',
        is_service: false,
        is_active: true,
        created_at: isoDaysAgo(20),
        updated_at: now,
      },
      {
        id: prodKettleId,
        business_id: bizId,
        category_id: catEssentialsId,
        supplier_id: supMetroId,
        name: 'Electric Kettle 1.5L',
        sku: 'SKU-KET-15',
        unit: 'pcs',
        cost_price_paise: 68000,
        selling_price_paise: 99900,
        gst_rate_bps: 1800,
        stock_quantity: 7,
        min_stock: 2,
        image_url: '',
        is_service: false,
        is_active: true,
        created_at: isoDaysAgo(35),
        updated_at: now,
      },
    ],
    customers: [
      {
        id: custRohitId,
        business_id: bizId,
        name: 'Rohit Sharma',
        phone: '+91 98111 22334',
        email: 'rohit@example.in',
        address: 'Kothrud, Pune',
        gstin: '',
        notes: 'Regular weekly buyer',
        created_at: isoDaysAgo(20),
        updated_at: now,
      },
      {
        id: custSnehaId,
        business_id: bizId,
        name: 'Sneha Patil',
        phone: '+91 98222 33445',
        email: 'sneha@example.in',
        address: 'Shivajinagar, Pune',
        gstin: '',
        notes: 'Monthly grocery credit account',
        created_at: isoDaysAgo(18),
        updated_at: now,
      },
      {
        id: custAmanId,
        business_id: bizId,
        name: 'Aman Patel',
        phone: '+91 98333 44556',
        email: 'aman@example.in',
        address: 'FC Road, Pune',
        gstin: '',
        notes: 'Cafe regular',
        created_at: isoDaysAgo(12),
        updated_at: now,
      },
    ],
    invoices: [
      {
        id: inv1Id,
        business_id: bizId,
        customer_id: custRohitId,
        invoice_number: 'INV-1001',
        source_module: 'core',
        status: 'paid',
        subtotal_paise: 173000,
        discount_paise: 0,
        tax_paise: 11450,
        total_paise: 184450,
        paid_paise: 184450,
        balance_paise: 0,
        issued_at: isoDaysAgo(8),
        due_date: null,
        notes: 'Weekly household order',
        created_by: userId,
        created_at: isoDaysAgo(8),
        updated_at: isoDaysAgo(8),
      },
      {
        id: inv2Id,
        business_id: bizId,
        customer_id: custSnehaId,
        invoice_number: 'INV-1002',
        source_module: 'retail',
        status: 'partial',
        subtotal_paise: 120000,
        discount_paise: 0,
        tax_paise: 16800,
        total_paise: 136800,
        paid_paise: 60000,
        balance_paise: 76800,
        issued_at: isoDaysAgo(4),
        due_date: dateDaysOffset(5),
        notes: 'Balance via UPI on Friday',
        created_by: userId,
        created_at: isoDaysAgo(4),
        updated_at: isoDaysAgo(4),
      },
      {
        id: inv3Id,
        business_id: bizId,
        customer_id: custAmanId,
        invoice_number: 'INV-1003',
        source_module: 'cafe',
        status: 'paid',
        subtotal_paise: 72000,
        discount_paise: 0,
        tax_paise: 3600,
        total_paise: 75600,
        paid_paise: 75600,
        balance_paise: 0,
        issued_at: isoDaysAgo(1),
        due_date: null,
        notes: 'Team coffee & snacks',
        created_by: userId,
        created_at: isoDaysAgo(1),
        updated_at: isoDaysAgo(1),
      },
      {
        id: inv4Id,
        business_id: bizId,
        customer_id: custRohitId,
        invoice_number: 'INV-1004',
        source_module: 'core',
        status: 'paid',
        subtotal_paise: 132500,
        discount_paise: 0,
        tax_paise: 6625,
        total_paise: 139125,
        paid_paise: 139125,
        balance_paise: 0,
        issued_at: now,
        due_date: null,
        notes: 'Counter UPI sale',
        created_by: userId,
        created_at: now,
        updated_at: now,
      },
    ],
    invoice_items: [
      {
        id: randomUUID(),
        business_id: bizId,
        invoice_id: inv1Id,
        product_id: prodAttaId,
        description: 'Aashirvaad Atta 5kg',
        quantity: 5,
        unit_price_paise: 26500,
        cost_price_paise: 21000,
        gst_rate_bps: 500,
        tax_paise: 6625,
        discount_paise: 0,
        line_total_paise: 139125,
        created_at: isoDaysAgo(8),
      },
      {
        id: randomUUID(),
        business_id: bizId,
        invoice_id: inv1Id,
        product_id: prodMaggiId,
        description: 'Maggi Noodles 70g',
        quantity: 28,
        unit_price_paise: 1400,
        cost_price_paise: 1100,
        gst_rate_bps: 1200,
        tax_paise: 4704,
        discount_paise: 0,
        line_total_paise: 43904,
        created_at: isoDaysAgo(8),
      },
      {
        id: randomUUID(),
        business_id: bizId,
        invoice_id: inv2Id,
        product_id: prodCokeId,
        description: 'Coca Cola 500ml',
        quantity: 15,
        unit_price_paise: 4000,
        cost_price_paise: 3000,
        gst_rate_bps: 2800,
        tax_paise: 16800,
        discount_paise: 0,
        line_total_paise: 76800,
        created_at: isoDaysAgo(4),
      },
      {
        id: randomUUID(),
        business_id: bizId,
        invoice_id: inv2Id,
        product_id: prodMilkId,
        description: 'Fresh Milk 1L',
        quantity: 9,
        unit_price_paise: 6600,
        cost_price_paise: 5400,
        gst_rate_bps: 0,
        tax_paise: 0,
        discount_paise: 0,
        line_total_paise: 59400,
        created_at: isoDaysAgo(4),
      },
      {
        id: randomUUID(),
        business_id: bizId,
        invoice_id: inv3Id,
        product_id: prodCoffeeId,
        description: 'Artisan Filter Coffee',
        quantity: 8,
        unit_price_paise: 9000,
        cost_price_paise: 3500,
        gst_rate_bps: 500,
        tax_paise: 3600,
        discount_paise: 0,
        line_total_paise: 75600,
        created_at: isoDaysAgo(1),
      },
      {
        id: randomUUID(),
        business_id: bizId,
        invoice_id: inv4Id,
        product_id: prodAttaId,
        description: 'Aashirvaad Atta 5kg',
        quantity: 5,
        unit_price_paise: 26500,
        cost_price_paise: 21000,
        gst_rate_bps: 500,
        tax_paise: 6625,
        discount_paise: 0,
        line_total_paise: 139125,
        created_at: now,
      },
    ],
    payments: [
      {
        id: randomUUID(),
        business_id: bizId,
        invoice_id: inv1Id,
        customer_id: custRohitId,
        amount_paise: 184450,
        method: 'upi',
        reference: 'UPI-88210',
        paid_at: isoDaysAgo(8),
        notes: 'Paid in full',
        created_by: userId,
        created_at: isoDaysAgo(8),
      },
      {
        id: randomUUID(),
        business_id: bizId,
        invoice_id: inv2Id,
        customer_id: custSnehaId,
        amount_paise: 60000,
        method: 'cash',
        reference: '',
        paid_at: isoDaysAgo(4),
        notes: 'Advance cash payment',
        created_by: userId,
        created_at: isoDaysAgo(4),
      },
      {
        id: randomUUID(),
        business_id: bizId,
        invoice_id: inv3Id,
        customer_id: custAmanId,
        amount_paise: 75600,
        method: 'upi',
        reference: 'UPI-91042',
        paid_at: isoDaysAgo(1),
        notes: 'Paid in full',
        created_by: userId,
        created_at: isoDaysAgo(1),
      },
      {
        id: randomUUID(),
        business_id: bizId,
        invoice_id: inv4Id,
        customer_id: custRohitId,
        amount_paise: 139125,
        method: 'upi',
        reference: 'UPI-99411',
        paid_at: now,
        notes: 'Paid at counter',
        created_by: userId,
        created_at: now,
      },
    ],
    expenses: [
      {
        id: randomUUID(),
        business_id: bizId,
        category: 'Electricity & Utilities',
        amount_paise: 42000,
        expense_date: dateDaysOffset(-5),
        payment_method: 'upi',
        description: 'Shop & fridge electricity bill',
        vendor_name: 'MSEDCL',
        created_by: userId,
        created_at: isoDaysAgo(5),
        updated_at: isoDaysAgo(5),
      },
      {
        id: randomUUID(),
        business_id: bizId,
        category: 'Packaging & Supplies',
        amount_paise: 18500,
        expense_date: dateDaysOffset(-1),
        payment_method: 'cash',
        description: 'Paper cups & carry bags',
        vendor_name: 'Pune Pack Co.',
        created_by: userId,
        created_at: isoDaysAgo(1),
        updated_at: isoDaysAgo(1),
      },
    ],
    inventory_movements: [
      {
        id: randomUUID(),
        business_id: bizId,
        product_id: prodAttaId,
        movement_type: 'sale',
        quantity_delta: -5,
        balance_after: 28,
        reference_type: 'invoice',
        reference_id: inv4Id,
        reason: 'Invoice INV-1004',
        created_by: userId,
        created_at: now,
      },
      {
        id: randomUUID(),
        business_id: bizId,
        product_id: prodCoffeeId,
        movement_type: 'sale',
        quantity_delta: -8,
        balance_after: 45,
        reference_type: 'invoice',
        reference_id: inv3Id,
        reason: 'Invoice INV-1003',
        created_by: userId,
        created_at: isoDaysAgo(1),
      },
    ],
    supplier_invoices: [
      {
        id: supInv1Id,
        business_id: bizId,
        supplier_id: supMetroId,
        invoice_number: 'MW-2026-412',
        invoice_date: dateDaysOffset(-6),
        due_date: dateDaysOffset(-1),
        subtotal_paise: 420000,
        tax_paise: 50400,
        total_paise: 470400,
        paid_paise: 150000,
        balance_paise: 320400,
        status: 'partial',
        notes: 'Weekly FMCG restock bill',
        raw_extracted_json: null,
        verified_at: isoDaysAgo(6),
        created_by: userId,
        created_at: isoDaysAgo(6),
        updated_at: isoDaysAgo(6),
      },
    ],
    supplier_payments: [
      {
        id: randomUUID(),
        business_id: bizId,
        supplier_invoice_id: supInv1Id,
        supplier_id: supMetroId,
        amount_paise: 150000,
        method: 'bank_transfer',
        reference: 'NEFT-30021',
        paid_at: isoDaysAgo(5),
        notes: 'Part settlement',
        created_by: userId,
        created_at: isoDaysAgo(5),
      },
    ],
    rooms: [
      {
        id: room101Id,
        business_id: bizId,
        room_number: '101',
        room_type: 'Deluxe AC',
        floor: '1',
        rate_per_night_paise: 240000,
        max_guests: 2,
        status: 'available',
        amenities: 'WiFi, AC, Breakfast',
        created_at: isoDaysAgo(20),
        updated_at: now,
      },
      {
        id: room102Id,
        business_id: bizId,
        room_number: '102',
        room_type: 'Standard',
        floor: '1',
        rate_per_night_paise: 160000,
        max_guests: 2,
        status: 'occupied',
        amenities: 'WiFi, TV',
        created_at: isoDaysAgo(20),
        updated_at: now,
      },
      {
        id: room201Id,
        business_id: bizId,
        room_number: '201',
        room_type: 'Family Suite',
        floor: '2',
        rate_per_night_paise: 380000,
        max_guests: 4,
        status: 'cleaning',
        amenities: 'WiFi, AC, Balcony',
        created_at: isoDaysAgo(20),
        updated_at: now,
      },
    ],
    bookings: [
      {
        id: randomUUID(),
        business_id: bizId,
        room_id: room102Id,
        customer_id: custRohitId,
        invoice_id: null,
        guest_name: 'Rohit Sharma',
        guest_phone: '+91 98111 22334',
        check_in_date: dateDaysOffset(-1),
        check_out_date: dateDaysOffset(2),
        guests_count: 2,
        status: 'checked_in',
        total_paise: 480000,
        notes: 'Corporate stay',
        created_by: userId,
        created_at: isoDaysAgo(1),
        updated_at: now,
      },
    ],
    housekeeping: [
      {
        id: randomUUID(),
        business_id: bizId,
        room_id: room201Id,
        status: 'pending',
        priority: 'high',
        assigned_to: 'Sunita',
        notes: 'Deep clean suite before afternoon check-in',
        scheduled_for: dateDaysOffset(0),
        completed_at: null,
        created_at: now,
        updated_at: now,
      },
    ],
    restaurant_tables: [
      {
        id: table1Id,
        business_id: bizId,
        table_number: 'T-1',
        capacity: 4,
        area: 'Main Floor',
        status: 'occupied',
        created_at: isoDaysAgo(20),
      },
      {
        id: table2Id,
        business_id: bizId,
        table_number: 'T-2',
        capacity: 2,
        area: 'Window Side',
        status: 'available',
        created_at: isoDaysAgo(20),
      },
    ],
    restaurant_orders: [
      {
        id: order1Id,
        business_id: bizId,
        table_id: table1Id,
        customer_id: custAmanId,
        invoice_id: null,
        order_number: 'KOT-1042',
        order_type: 'dine_in',
        status: 'preparing',
        total_paise: 18000,
        notes: 'Less sugar in filter coffee',
        created_by: userId,
        created_at: now,
        updated_at: now,
      },
    ],
    restaurant_order_items: [
      {
        id: randomUUID(),
        business_id: bizId,
        order_id: order1Id,
        product_id: prodCoffeeId,
        item_name: 'Artisan Filter Coffee',
        quantity: 2,
        unit_price_paise: 9000,
        kitchen_status: 'cooking',
        notes: '',
        created_at: now,
      },
    ],
    recipes: [
      {
        id: recipeCoffeeId,
        business_id: bizId,
        product_id: prodCoffeeId,
        yield_servings: 1,
        prep_notes: 'Fresh decoction with steamed milk',
        created_at: isoDaysAgo(15),
        updated_at: isoDaysAgo(15),
      },
    ],
    recipe_ingredients: [
      {
        id: randomUUID(),
        business_id: bizId,
        recipe_id: recipeCoffeeId,
        ingredient_product_id: prodMilkId,
        quantity_per_serving: 0.2,
        unit: 'ltr',
        created_at: isoDaysAgo(15),
      },
    ],
    ai_reports: [],
    ai_recommendations: [],
    ai_usage_logs: [],
  };
}

export function loadLocalDb(): LocalDbSchema {
  const filePath = getDbFilePath();
  if (fs.existsSync(/*turbopackIgnore: true*/ filePath)) {
    try {
      const parsed = JSON.parse(
        fs.readFileSync(/*turbopackIgnore: true*/ filePath, 'utf8')
      ) as Partial<LocalDbSchema>;
      const normalized = {} as LocalDbSchema;
      for (const table of ALL_TABLES) {
        normalized[table] = Array.isArray(parsed[table]) ? (parsed[table] as LocalRow[]) : [];
      }
      if (normalized.businesses.length === 0) {
        const seeded = createInitialLocalDb();
        saveLocalDb(seeded);
        return seeded;
      }
      return normalized;
    } catch {
      const seeded = createInitialLocalDb();
      saveLocalDb(seeded);
      return seeded;
    }
  }

  if (!process.env.BIZOS_LOCAL_DB_PATH && globalForDb.__bizosMemoryFallback) {
    return globalForDb.__bizosMemoryFallback;
  }

  const seeded = createInitialLocalDb();
  saveLocalDb(seeded);
  return seeded;
}

export function saveLocalDb(db: LocalDbSchema): void {
  if (!process.env.BIZOS_LOCAL_DB_PATH) {
    globalForDb.__bizosMemoryFallback = db;
  }
  try {
    fs.writeFileSync(/*turbopackIgnore: true*/ getDbFilePath(), JSON.stringify(db, null, 2), 'utf8');
  } catch {
    // Fallback safely to in-memory state on read-only serverless filesystems
  }
}

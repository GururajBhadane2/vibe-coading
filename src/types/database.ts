export type BusinessType = 'retail' | 'hotel' | 'cafe' | 'supplier';
export type ModuleKey = 'retail' | 'hotel' | 'cafe' | 'supplier' | 'intelligence';
export type PaymentMethod = 'cash' | 'upi' | 'card' | 'bank_transfer' | 'other';

export interface Profile {
  id: string;
  full_name: string;
  email: string;
  phone: string;
  avatar_url: string;
}

export interface Business {
  id: string;
  owner_id: string;
  name: string;
  business_type: BusinessType;
  owner_name: string;
  email: string;
  phone: string;
  address: string;
  state: string;
  gstin: string;
  currency: string;
  is_demo: boolean;
  created_at: string;
  updated_at: string;
}

export interface BusinessSettings {
  id: string;
  business_id: string;
  invoice_prefix: string;
  next_invoice_number: number;
  gst_enabled: boolean;
  default_gst_bps: number;
  low_stock_default_min: number;
  daily_ai_limit: number;
}

export interface EnabledModule {
  id: string;
  business_id: string;
  module_key: ModuleKey;
  enabled: boolean;
}

export interface ProductCategory {
  id: string;
  business_id: string;
  name: string;
  description: string;
}

export interface Supplier {
  id: string;
  business_id: string;
  name: string;
  contact_name: string;
  phone: string;
  email: string;
  gstin: string;
  address: string;
  lead_time_days: number;
  notes: string;
  created_at: string;
}

export interface Product {
  id: string;
  business_id: string;
  category_id: string | null;
  supplier_id: string | null;
  name: string;
  sku: string;
  unit: string;
  cost_price_paise: number;
  selling_price_paise: number;
  gst_rate_bps: number;
  stock_quantity: number;
  min_stock: number;
  image_url: string;
  is_service: boolean;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  category?: { name: string } | null;
  supplier?: { name: string } | null;
}

export interface Customer {
  id: string;
  business_id: string;
  name: string;
  phone: string;
  email: string;
  address: string;
  gstin: string;
  notes: string;
  created_at: string;
}

export interface Invoice {
  id: string;
  business_id: string;
  customer_id: string | null;
  invoice_number: string;
  source_module: 'core' | 'retail' | 'hotel' | 'cafe';
  status: 'paid' | 'partial' | 'credit' | 'cancelled';
  subtotal_paise: number;
  discount_paise: number;
  tax_paise: number;
  total_paise: number;
  paid_paise: number;
  balance_paise: number;
  issued_at: string;
  due_date: string | null;
  notes: string;
  customer?: { name: string; phone: string } | null;
}

export interface InvoiceItem {
  id: string;
  business_id: string;
  invoice_id: string;
  product_id: string | null;
  description: string;
  quantity: number;
  unit_price_paise: number;
  cost_price_paise: number;
  gst_rate_bps: number;
  tax_paise: number;
  discount_paise: number;
  line_total_paise: number;
}

export interface Expense {
  id: string;
  business_id: string;
  category: string;
  amount_paise: number;
  expense_date: string;
  payment_method: PaymentMethod;
  description: string;
  vendor_name: string;
  created_at: string;
}

export interface SupplierInvoice {
  id: string;
  business_id: string;
  supplier_id: string;
  invoice_number: string;
  invoice_date: string;
  due_date: string;
  subtotal_paise: number;
  tax_paise: number;
  total_paise: number;
  paid_paise: number;
  balance_paise: number;
  status: 'unpaid' | 'partial' | 'paid' | 'overdue';
  notes: string;
  verified_at: string | null;
  supplier?: { name: string } | null;
}

export interface Room {
  id: string;
  business_id: string;
  room_number: string;
  room_type: string;
  floor: string;
  rate_per_night_paise: number;
  max_guests: number;
  status: 'available' | 'occupied' | 'cleaning' | 'maintenance';
  amenities: string;
}

export interface Booking {
  id: string;
  business_id: string;
  room_id: string;
  customer_id: string | null;
  invoice_id: string | null;
  guest_name: string;
  guest_phone: string;
  check_in_date: string;
  check_out_date: string;
  guests_count: number;
  status: 'reserved' | 'checked_in' | 'checked_out' | 'cancelled';
  total_paise: number;
  notes: string;
  room?: { room_number: string; room_type: string; rate_per_night_paise: number } | null;
}

export interface HousekeepingTask {
  id: string;
  business_id: string;
  room_id: string;
  status: 'pending' | 'in_progress' | 'completed' | 'inspected';
  priority: 'low' | 'normal' | 'high';
  assigned_to: string;
  notes: string;
  scheduled_for: string;
  room?: { room_number: string } | null;
}

export interface RestaurantTable {
  id: string;
  business_id: string;
  table_number: string;
  capacity: number;
  area: string;
  status: 'available' | 'occupied' | 'reserved';
}

export interface RestaurantOrder {
  id: string;
  business_id: string;
  table_id: string | null;
  customer_id: string | null;
  invoice_id: string | null;
  order_number: string;
  order_type: 'dine_in' | 'takeaway' | 'delivery';
  status: 'pending' | 'preparing' | 'ready' | 'served' | 'billed' | 'cancelled';
  total_paise: number;
  notes: string;
  created_at: string;
  table?: { table_number: string } | null;
  items?: RestaurantOrderItem[];
}

export interface RestaurantOrderItem {
  id: string;
  business_id: string;
  order_id: string;
  product_id: string | null;
  item_name: string;
  quantity: number;
  unit_price_paise: number;
  kitchen_status: 'queued' | 'cooking' | 'ready' | 'served';
  notes: string;
}

export interface RecipeWithIngredients {
  id: string;
  business_id: string;
  product_id: string;
  yield_servings: number;
  prep_notes: string;
  product?: { name: string; selling_price_paise: number } | null;
  ingredients: Array<{
    id: string;
    ingredient_product_id: string;
    quantity_per_serving: number;
    unit: string;
    ingredient?: { name: string; cost_price_paise: number; unit: string } | null;
  }>;
}

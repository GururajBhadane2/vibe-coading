-- BizOS AI: 002_rls_and_rpcs.sql
-- Row Level Security policies, auth triggers, explicit grants, and transactional RPC functions.

-- ============================================================================
-- 1. PROFILE AUTO-SYNC ON SIGNUP
-- ============================================================================

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, email)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', ''),
    COALESCE(NEW.email, '')
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ============================================================================
-- 2. MEMBERSHIP HELPER (SECURITY DEFINER FOR CLEAN RLS EVALUATION)
-- ============================================================================

CREATE OR REPLACE FUNCTION public.is_business_member(target_business_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT auth.uid() IS NOT NULL
    AND EXISTS (
      SELECT 1
      FROM public.business_members bm
      WHERE bm.business_id = target_business_id
        AND bm.user_id = auth.uid()
    );
$$;

REVOKE ALL ON FUNCTION public.is_business_member(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_business_member(UUID) TO authenticated;

-- ============================================================================
-- 3. GRANTS & ENABLE RLS ON ALL 27 TABLES
-- ============================================================================

GRANT USAGE ON SCHEMA public TO anon, authenticated;
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated;

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.businesses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.business_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.business_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.enabled_modules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.suppliers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invoice_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory_movements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.supplier_invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.supplier_payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.housekeeping ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.restaurant_tables ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.restaurant_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.restaurant_order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recipes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recipe_ingredients ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_recommendations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_usage_logs ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- 4. RLS POLICIES
-- ============================================================================

-- profiles: user owns their own profile
CREATE POLICY "profiles_select_own" ON public.profiles
  FOR SELECT TO authenticated USING ((SELECT auth.uid()) = id);
CREATE POLICY "profiles_insert_own" ON public.profiles
  FOR INSERT TO authenticated WITH CHECK ((SELECT auth.uid()) = id);
CREATE POLICY "profiles_update_own" ON public.profiles
  FOR UPDATE TO authenticated
  USING ((SELECT auth.uid()) = id)
  WITH CHECK ((SELECT auth.uid()) = id);

-- businesses: members can view, owners can create/update/delete
CREATE POLICY "businesses_select_member" ON public.businesses
  FOR SELECT TO authenticated USING (public.is_business_member(id) OR owner_id = (SELECT auth.uid()));
CREATE POLICY "businesses_insert_owner" ON public.businesses
  FOR INSERT TO authenticated WITH CHECK (owner_id = (SELECT auth.uid()));
CREATE POLICY "businesses_update_owner" ON public.businesses
  FOR UPDATE TO authenticated
  USING (owner_id = (SELECT auth.uid()))
  WITH CHECK (owner_id = (SELECT auth.uid()));
CREATE POLICY "businesses_delete_owner" ON public.businesses
  FOR DELETE TO authenticated USING (owner_id = (SELECT auth.uid()));

-- business_members: members can read roster, owner can manage
CREATE POLICY "business_members_select" ON public.business_members
  FOR SELECT TO authenticated USING (public.is_business_member(business_id) OR user_id = (SELECT auth.uid()));
CREATE POLICY "business_members_insert" ON public.business_members
  FOR INSERT TO authenticated WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.businesses b
      WHERE b.id = business_id AND b.owner_id = (SELECT auth.uid())
    )
  );
CREATE POLICY "business_members_delete" ON public.business_members
  FOR DELETE TO authenticated USING (
    EXISTS (
      SELECT 1 FROM public.businesses b
      WHERE b.id = business_id AND b.owner_id = (SELECT auth.uid())
    )
  );

-- Helper macro pattern: standard member CRUD policies for every business-owned table
DO $$
DECLARE
  tbl TEXT;
  business_tables TEXT[] := ARRAY[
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
    'ai_usage_logs'
  ];
BEGIN
  FOREACH tbl IN ARRAY business_tables LOOP
    EXECUTE format(
      'CREATE POLICY "%I_select_member" ON public.%I FOR SELECT TO authenticated USING (public.is_business_member(business_id));',
      tbl, tbl
    );
    EXECUTE format(
      'CREATE POLICY "%I_insert_member" ON public.%I FOR INSERT TO authenticated WITH CHECK (public.is_business_member(business_id));',
      tbl, tbl
    );
    EXECUTE format(
      'CREATE POLICY "%I_update_member" ON public.%I FOR UPDATE TO authenticated USING (public.is_business_member(business_id)) WITH CHECK (public.is_business_member(business_id));',
      tbl, tbl
    );
    EXECUTE format(
      'CREATE POLICY "%I_delete_member" ON public.%I FOR DELETE TO authenticated USING (public.is_business_member(business_id));',
      tbl, tbl
    );
  END LOOP;
END $$;

-- ============================================================================
-- 5. TRANSACTIONAL ATOMIC RPCS
-- ============================================================================

-- 5A. Onboarding: create business + owner membership + settings + modules atomically
CREATE OR REPLACE FUNCTION public.create_business_with_onboarding(
  p_name TEXT,
  p_business_type TEXT,
  p_owner_name TEXT,
  p_email TEXT,
  p_phone TEXT,
  p_address TEXT DEFAULT '',
  p_state TEXT DEFAULT '',
  p_gstin TEXT DEFAULT '',
  p_currency TEXT DEFAULT 'INR',
  p_modules TEXT[] DEFAULT ARRAY['intelligence']::TEXT[],
  p_is_demo BOOLEAN DEFAULT FALSE
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_business_id UUID;
  v_mod TEXT;
  v_all_modules TEXT[] := ARRAY['retail', 'hotel', 'cafe', 'supplier', 'intelligence'];
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  INSERT INTO public.businesses (
    owner_id, name, business_type, owner_name, email, phone, address, state, gstin, currency, is_demo
  ) VALUES (
    v_user_id, p_name, p_business_type, p_owner_name, p_email, p_phone, p_address, p_state, p_gstin, p_currency, p_is_demo
  )
  RETURNING id INTO v_business_id;

  INSERT INTO public.business_members (business_id, user_id, role)
  VALUES (v_business_id, v_user_id, 'owner');

  INSERT INTO public.business_settings (business_id)
  VALUES (v_business_id);

  FOREACH v_mod IN ARRAY v_all_modules LOOP
    INSERT INTO public.enabled_modules (business_id, module_key, enabled)
    VALUES (
      v_business_id,
      v_mod,
      (v_mod = ANY(p_modules) OR v_mod = 'intelligence')
    );
  END LOOP;

  RETURN v_business_id;
END;
$$;

REVOKE ALL ON FUNCTION public.create_business_with_onboarding(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT[], BOOLEAN) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_business_with_onboarding(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT[], BOOLEAN) TO authenticated;

-- 5B. Atomic Invoice Creation: locks products, prevents negative stock, records ledger & payment
CREATE OR REPLACE FUNCTION public.create_invoice_atomic(
  p_business_id UUID,
  p_customer_id UUID,
  p_source_module TEXT,
  p_discount_paise BIGINT,
  p_paid_paise BIGINT,
  p_payment_method TEXT,
  p_due_date DATE,
  p_notes TEXT,
  p_items JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_prefix TEXT;
  v_next_num INTEGER;
  v_invoice_number TEXT;
  v_invoice_id UUID;
  v_item JSONB;
  v_product RECORD;
  v_qty NUMERIC(12, 3);
  v_unit_price BIGINT;
  v_gst_bps INTEGER;
  v_item_discount BIGINT;
  v_line_base BIGINT;
  v_line_tax BIGINT;
  v_line_total BIGINT;
  v_subtotal BIGINT := 0;
  v_tax_total BIGINT := 0;
  v_total BIGINT := 0;
  v_paid BIGINT := GREATEST(0, COALESCE(p_paid_paise, 0));
  v_balance BIGINT := 0;
  v_status TEXT;
  v_new_stock NUMERIC(12, 3);
BEGIN
  IF v_user_id IS NULL OR NOT public.is_business_member(p_business_id) THEN
    RAISE EXCEPTION 'Unauthorized business access';
  END IF;

  IF p_items IS NULL OR jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'Invoice must contain at least one item';
  END IF;

  SELECT invoice_prefix, next_invoice_number
  INTO v_prefix, v_next_num
  FROM public.business_settings
  WHERE business_id = p_business_id
  FOR UPDATE;

  IF NOT FOUND THEN
    v_prefix := 'INV';
    v_next_num := 1001;
  ELSE
    UPDATE public.business_settings
    SET next_invoice_number = v_next_num + 1, updated_at = NOW()
    WHERE business_id = p_business_id;
  END IF;

  v_invoice_number := v_prefix || '-' || v_next_num::TEXT;

  -- First pass: validate products, lock inventory, compute exact paise totals
  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items) LOOP
    v_qty := (v_item->>'quantity')::NUMERIC(12, 3);
    IF v_qty <= 0 THEN
      RAISE EXCEPTION 'Item quantity must be positive';
    END IF;

    v_unit_price := (v_item->>'unit_price_paise')::BIGINT;
    v_gst_bps := COALESCE((v_item->>'gst_rate_bps')::INTEGER, 0);
    v_item_discount := GREATEST(0, COALESCE((v_item->>'discount_paise')::BIGINT, 0));

    IF (v_item->>'product_id') IS NOT NULL AND (v_item->>'product_id') <> '' THEN
      SELECT id, name, stock_quantity, is_service, cost_price_paise
      INTO v_product
      FROM public.products
      WHERE id = (v_item->>'product_id')::UUID AND business_id = p_business_id
      FOR UPDATE;

      IF NOT FOUND THEN
        RAISE EXCEPTION 'Product not found in this business';
      END IF;

      IF NOT v_product.is_service AND v_product.stock_quantity < v_qty THEN
        RAISE EXCEPTION 'Insufficient stock for "%": available %, requested %',
          v_product.name, v_product.stock_quantity, v_qty;
      END IF;
    END IF;

    v_line_base := GREATEST(0, ROUND(v_qty * v_unit_price)::BIGINT - v_item_discount);
    v_line_tax := ROUND((v_line_base::NUMERIC * v_gst_bps) / 10000)::BIGINT;
    v_subtotal := v_subtotal + v_line_base;
    v_tax_total := v_tax_total + v_line_tax;
  END LOOP;

  v_total := GREATEST(0, v_subtotal + v_tax_total - GREATEST(0, COALESCE(p_discount_paise, 0)));
  IF v_paid > v_total THEN
    v_paid := v_total;
  END IF;
  v_balance := v_total - v_paid;

  IF v_balance = 0 THEN
    v_status := 'paid';
  ELSIF v_paid > 0 THEN
    v_status := 'partial';
  ELSE
    v_status := 'credit';
  END IF;

  INSERT INTO public.invoices (
    business_id, customer_id, invoice_number, source_module, status,
    subtotal_paise, discount_paise, tax_paise, total_paise, paid_paise, balance_paise,
    due_date, notes, created_by
  ) VALUES (
    p_business_id, p_customer_id, v_invoice_number, COALESCE(p_source_module, 'core'), v_status,
    v_subtotal, GREATEST(0, COALESCE(p_discount_paise, 0)), v_tax_total, v_total, v_paid, v_balance,
    p_due_date, COALESCE(p_notes, ''), v_user_id
  )
  RETURNING id INTO v_invoice_id;

  -- Second pass: insert items and deduct inventory
  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items) LOOP
    v_qty := (v_item->>'quantity')::NUMERIC(12, 3);
    v_unit_price := (v_item->>'unit_price_paise')::BIGINT;
    v_gst_bps := COALESCE((v_item->>'gst_rate_bps')::INTEGER, 0);
    v_item_discount := GREATEST(0, COALESCE((v_item->>'discount_paise')::BIGINT, 0));
    v_line_base := GREATEST(0, ROUND(v_qty * v_unit_price)::BIGINT - v_item_discount);
    v_line_tax := ROUND((v_line_base::NUMERIC * v_gst_bps) / 10000)::BIGINT;
    v_line_total := v_line_base + v_line_tax;

    IF (v_item->>'product_id') IS NOT NULL AND (v_item->>'product_id') <> '' THEN
      SELECT id, name, stock_quantity, is_service, cost_price_paise
      INTO v_product
      FROM public.products
      WHERE id = (v_item->>'product_id')::UUID AND business_id = p_business_id;

      INSERT INTO public.invoice_items (
        business_id, invoice_id, product_id, description, quantity,
        unit_price_paise, cost_price_paise, gst_rate_bps, tax_paise, discount_paise, line_total_paise
      ) VALUES (
        p_business_id, v_invoice_id, v_product.id,
        COALESCE(NULLIF(v_item->>'description', ''), v_product.name),
        v_qty, v_unit_price, v_product.cost_price_paise, v_gst_bps, v_line_tax, v_item_discount, v_line_total
      );

      IF NOT v_product.is_service THEN
        v_new_stock := v_product.stock_quantity - v_qty;
        UPDATE public.products
        SET stock_quantity = v_new_stock, updated_at = NOW()
        WHERE id = v_product.id;

        INSERT INTO public.inventory_movements (
          business_id, product_id, movement_type, quantity_delta, balance_after,
          reference_type, reference_id, reason, created_by
        ) VALUES (
          p_business_id, v_product.id, 'sale', -v_qty, v_new_stock,
          'invoice', v_invoice_id, 'Invoice ' || v_invoice_number, v_user_id
        );
      END IF;
    ELSE
      INSERT INTO public.invoice_items (
        business_id, invoice_id, product_id, description, quantity,
        unit_price_paise, cost_price_paise, gst_rate_bps, tax_paise, discount_paise, line_total_paise
      ) VALUES (
        p_business_id, v_invoice_id, NULL,
        COALESCE(v_item->>'description', 'Item'),
        v_qty, v_unit_price, 0, v_gst_bps, v_line_tax, v_item_discount, v_line_total
      );
    END IF;
  END LOOP;

  IF v_paid > 0 THEN
    INSERT INTO public.payments (
      business_id, invoice_id, customer_id, amount_paise, method, notes, created_by
    ) VALUES (
      p_business_id, v_invoice_id, p_customer_id, v_paid, COALESCE(p_payment_method, 'cash'),
      'Initial payment for ' || v_invoice_number, v_user_id
    );
  END IF;

  RETURN jsonb_build_object(
    'invoice_id', v_invoice_id,
    'invoice_number', v_invoice_number,
    'total_paise', v_total,
    'paid_paise', v_paid,
    'balance_paise', v_balance,
    'status', v_status
  );
END;
$$;

REVOKE ALL ON FUNCTION public.create_invoice_atomic(UUID, UUID, TEXT, BIGINT, BIGINT, TEXT, DATE, TEXT, JSONB) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_invoice_atomic(UUID, UUID, TEXT, BIGINT, BIGINT, TEXT, DATE, TEXT, JSONB) TO authenticated;

-- 5C. Atomic Invoice Payment Recording
CREATE OR REPLACE FUNCTION public.record_invoice_payment_atomic(
  p_business_id UUID,
  p_invoice_id UUID,
  p_amount_paise BIGINT,
  p_method TEXT DEFAULT 'upi',
  p_reference TEXT DEFAULT '',
  p_notes TEXT DEFAULT ''
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_inv RECORD;
  v_new_paid BIGINT;
  v_new_balance BIGINT;
  v_new_status TEXT;
BEGIN
  IF v_user_id IS NULL OR NOT public.is_business_member(p_business_id) THEN
    RAISE EXCEPTION 'Unauthorized business access';
  END IF;

  IF p_amount_paise <= 0 THEN
    RAISE EXCEPTION 'Payment amount must be positive';
  END IF;

  SELECT * INTO v_inv
  FROM public.invoices
  WHERE id = p_invoice_id AND business_id = p_business_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Invoice not found';
  END IF;

  IF v_inv.status = 'cancelled' THEN
    RAISE EXCEPTION 'Cannot record payment on a cancelled invoice';
  END IF;

  IF p_amount_paise > v_inv.balance_paise THEN
    RAISE EXCEPTION 'Payment exceeds outstanding balance';
  END IF;

  v_new_paid := v_inv.paid_paise + p_amount_paise;
  v_new_balance := v_inv.total_paise - v_new_paid;
  v_new_status := CASE WHEN v_new_balance = 0 THEN 'paid' ELSE 'partial' END;

  INSERT INTO public.payments (
    business_id, invoice_id, customer_id, amount_paise, method, reference, notes, created_by
  ) VALUES (
    p_business_id, p_invoice_id, v_inv.customer_id, p_amount_paise, COALESCE(p_method, 'upi'), COALESCE(p_reference, ''), COALESCE(p_notes, ''), v_user_id
  );

  UPDATE public.invoices
  SET paid_paise = v_new_paid, balance_paise = v_new_balance, status = v_new_status, updated_at = NOW()
  WHERE id = p_invoice_id;

  RETURN jsonb_build_object(
    'invoice_id', p_invoice_id,
    'paid_paise', v_new_paid,
    'balance_paise', v_new_balance,
    'status', v_new_status
  );
END;
$$;

REVOKE ALL ON FUNCTION public.record_invoice_payment_atomic(UUID, UUID, BIGINT, TEXT, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.record_invoice_payment_atomic(UUID, UUID, BIGINT, TEXT, TEXT, TEXT) TO authenticated;

-- 5D. Atomic Hotel Booking Creation with Conflict Prevention
CREATE OR REPLACE FUNCTION public.create_booking_atomic(
  p_business_id UUID,
  p_room_id UUID,
  p_customer_id UUID,
  p_guest_name TEXT,
  p_guest_phone TEXT,
  p_check_in_date DATE,
  p_check_out_date DATE,
  p_guests_count INTEGER,
  p_notes TEXT DEFAULT ''
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_room RECORD;
  v_conflict_count INTEGER;
  v_nights INTEGER;
  v_booking_id UUID;
BEGIN
  IF v_user_id IS NULL OR NOT public.is_business_member(p_business_id) THEN
    RAISE EXCEPTION 'Unauthorized business access';
  END IF;

  IF p_check_out_date <= p_check_in_date THEN
    RAISE EXCEPTION 'Check-out date must be after check-in date';
  END IF;

  SELECT * INTO v_room
  FROM public.rooms
  WHERE id = p_room_id AND business_id = p_business_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Room not found';
  END IF;

  SELECT COUNT(*) INTO v_conflict_count
  FROM public.bookings
  WHERE business_id = p_business_id
    AND room_id = p_room_id
    AND status IN ('reserved', 'checked_in')
    AND check_in_date < p_check_out_date
    AND check_out_date > p_check_in_date;

  IF v_conflict_count > 0 THEN
    RAISE EXCEPTION 'Room % is already booked for overlapping dates', v_room.room_number;
  END IF;

  v_nights := p_check_out_date - p_check_in_date;

  INSERT INTO public.bookings (
    business_id, room_id, customer_id, guest_name, guest_phone,
    check_in_date, check_out_date, guests_count, status, total_paise, notes, created_by
  ) VALUES (
    p_business_id, p_room_id, p_customer_id, p_guest_name, COALESCE(p_guest_phone, ''),
    p_check_in_date, p_check_out_date, GREATEST(1, COALESCE(p_guests_count, 1)), 'reserved',
    v_nights * v_room.rate_per_night_paise, COALESCE(p_notes, ''), v_user_id
  )
  RETURNING id INTO v_booking_id;

  RETURN v_booking_id;
END;
$$;

REVOKE ALL ON FUNCTION public.create_booking_atomic(UUID, UUID, UUID, TEXT, TEXT, DATE, DATE, INTEGER, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_booking_atomic(UUID, UUID, UUID, TEXT, TEXT, DATE, DATE, INTEGER, TEXT) TO authenticated;

-- 5E. Atomic Supplier Payment Recording
CREATE OR REPLACE FUNCTION public.record_supplier_payment_atomic(
  p_business_id UUID,
  p_supplier_invoice_id UUID,
  p_amount_paise BIGINT,
  p_method TEXT DEFAULT 'bank_transfer',
  p_reference TEXT DEFAULT '',
  p_notes TEXT DEFAULT ''
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_si RECORD;
  v_new_paid BIGINT;
  v_new_balance BIGINT;
  v_new_status TEXT;
BEGIN
  IF v_user_id IS NULL OR NOT public.is_business_member(p_business_id) THEN
    RAISE EXCEPTION 'Unauthorized business access';
  END IF;

  IF p_amount_paise <= 0 THEN
    RAISE EXCEPTION 'Payment amount must be positive';
  END IF;

  SELECT * INTO v_si
  FROM public.supplier_invoices
  WHERE id = p_supplier_invoice_id AND business_id = p_business_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Supplier invoice not found';
  END IF;

  IF p_amount_paise > v_si.balance_paise THEN
    RAISE EXCEPTION 'Payment exceeds outstanding supplier balance';
  END IF;

  v_new_paid := v_si.paid_paise + p_amount_paise;
  v_new_balance := v_si.total_paise - v_new_paid;
  v_new_status := CASE WHEN v_new_balance = 0 THEN 'paid' ELSE 'partial' END;

  INSERT INTO public.supplier_payments (
    business_id, supplier_invoice_id, supplier_id, amount_paise, method, reference, notes, created_by
  ) VALUES (
    p_business_id, p_supplier_invoice_id, v_si.supplier_id, p_amount_paise, COALESCE(p_method, 'bank_transfer'),
    COALESCE(p_reference, ''), COALESCE(p_notes, ''), v_user_id
  );

  UPDATE public.supplier_invoices
  SET paid_paise = v_new_paid, balance_paise = v_new_balance, status = v_new_status, updated_at = NOW()
  WHERE id = p_supplier_invoice_id;

  RETURN jsonb_build_object(
    'supplier_invoice_id', p_supplier_invoice_id,
    'paid_paise', v_new_paid,
    'balance_paise', v_new_balance,
    'status', v_new_status
  );
END;
$$;

REVOKE ALL ON FUNCTION public.record_supplier_payment_atomic(UUID, UUID, BIGINT, TEXT, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.record_supplier_payment_atomic(UUID, UUID, BIGINT, TEXT, TEXT, TEXT) TO authenticated;

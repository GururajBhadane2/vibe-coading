import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createLocalSupabaseClient } from '@/lib/local-db/client';
import { LOCAL_DEFAULT_BUSINESS_ID } from '@/lib/local-db/store';

describe('Open Workspace Local DB & Atomic RPCs', () => {
  let tmpDbPath = '';

  beforeEach(() => {
    tmpDbPath = path.join(
      os.tmpdir(),
      `bizos-test-db-${Date.now()}-${Math.random().toString(16).slice(2)}.json`
    );
    process.env.BIZOS_LOCAL_DB_PATH = tmpDbPath;
  });

  afterEach(() => {
    delete process.env.BIZOS_LOCAL_DB_PATH;
    if (tmpDbPath && fs.existsSync(tmpDbPath)) {
      fs.unlinkSync(tmpDbPath);
    }
  });

  it('hydrates seeded business memberships and nested relations', async () => {
    const db = createLocalSupabaseClient();
    const {
      data: { user },
    } = await db.auth.getUser();
    expect(user).not.toBeNull();

    const { data: memberships } = await db
      .from('business_members')
      .select('business_id, role, businesses(*)')
      .eq('user_id', user!.id);

    expect(memberships).toHaveLength(1);
    expect(memberships?.[0]?.business_id).toBe(LOCAL_DEFAULT_BUSINESS_ID);

    const { data: recipes } = await db
      .from('recipes')
      .select(
        '*, product:products(name, selling_price_paise), ingredients:recipe_ingredients(*, ingredient:products(name, cost_price_paise, unit))'
      )
      .eq('business_id', LOCAL_DEFAULT_BUSINESS_ID);

    expect(recipes).toHaveLength(1);
    expect(recipes?.[0]?.product?.name).toBe('Artisan Filter Coffee');
    expect(recipes?.[0]?.ingredients?.[0]?.ingredient?.name).toBe('Fresh Milk 1L');
  });

  it('creates invoices atomically, deducts stock, and records partial payments', async () => {
    const db = createLocalSupabaseClient();
    const { data: products } = await db
      .from('products')
      .select('id, name, stock_quantity, selling_price_paise, gst_rate_bps')
      .eq('business_id', LOCAL_DEFAULT_BUSINESS_ID)
      .eq('sku', 'SKU-ATTA-5K');

    const atta = products?.[0];
    expect(atta).toBeDefined();
    const startingStock = Number(atta!.stock_quantity);

    const { data: invResult, error: invErr } = await db.rpc('create_invoice_atomic', {
      p_business_id: LOCAL_DEFAULT_BUSINESS_ID,
      p_customer_id: null,
      p_source_module: 'retail',
      p_discount_paise: 0,
      p_paid_paise: 10000,
      p_payment_method: 'upi',
      p_due_date: null,
      p_notes: 'Open mode test invoice',
      p_items: [
        {
          product_id: atta!.id,
          description: atta!.name,
          quantity: 2,
          unit_price_paise: atta!.selling_price_paise,
          gst_rate_bps: atta!.gst_rate_bps,
          discount_paise: 0,
        },
      ],
    });

    expect(invErr).toBeNull();
    expect(invResult?.status).toBe('partial');

    const { data: updatedProd } = await db
      .from('products')
      .select('stock_quantity')
      .eq('id', atta!.id)
      .single();
    expect(Number(updatedProd?.stock_quantity)).toBe(startingStock - 2);

    const { data: payRes, error: payErr } = await db.rpc('record_invoice_payment_atomic', {
      p_business_id: LOCAL_DEFAULT_BUSINESS_ID,
      p_invoice_id: invResult.invoice_id,
      p_amount_paise: invResult.balance_paise,
      p_method: 'upi',
    });

    expect(payErr).toBeNull();
    expect(payRes?.status).toBe('paid');
    expect(payRes?.balance_paise).toBe(0);
  });

  it('prevents overlapping hotel bookings in atomic booking RPC', async () => {
    const db = createLocalSupabaseClient();
    const { data: rooms } = await db
      .from('rooms')
      .select('id')
      .eq('business_id', LOCAL_DEFAULT_BUSINESS_ID)
      .eq('room_number', '101');

    const roomId = rooms?.[0]?.id;
    expect(roomId).toBeDefined();

    const first = await db.rpc('create_booking_atomic', {
      p_business_id: LOCAL_DEFAULT_BUSINESS_ID,
      p_room_id: roomId,
      p_customer_id: null,
      p_guest_name: 'Guest One',
      p_guest_phone: '9999999999',
      p_check_in_date: '2026-12-20',
      p_check_out_date: '2026-12-23',
      p_guests_count: 2,
      p_notes: '',
    });
    expect(first.error).toBeNull();

    const conflict = await db.rpc('create_booking_atomic', {
      p_business_id: LOCAL_DEFAULT_BUSINESS_ID,
      p_room_id: roomId,
      p_customer_id: null,
      p_guest_name: 'Guest Two',
      p_guest_phone: '8888888888',
      p_check_in_date: '2026-12-21',
      p_check_out_date: '2026-12-24',
      p_guests_count: 1,
      p_notes: '',
    });
    expect(conflict.error?.message).toContain('already booked');
  });

  it('provisions new businesses via onboarding RPC and settles supplier invoices atomically', async () => {
    const db = createLocalSupabaseClient();
    const { data: newBizId, error: onbErr } = await db.rpc('create_business_with_onboarding', {
      p_name: 'Sunrise Cafe',
      p_business_type: 'cafe',
      p_owner_name: 'Ananya Rao',
      p_email: 'ananya@sunrisecafe.in',
      p_phone: '+91 98000 11111',
      p_address: 'Indiranagar, Bengaluru',
      p_state: 'Karnataka',
      p_gstin: '',
      p_currency: 'INR',
      p_modules: ['cafe', 'intelligence'],
      p_is_demo: false,
    });

    expect(onbErr).toBeNull();
    expect(typeof newBizId).toBe('string');

    const { data: supInvoices } = await db
      .from('supplier_invoices')
      .select('id, balance_paise')
      .eq('business_id', LOCAL_DEFAULT_BUSINESS_ID);

    const targetSi = supInvoices?.[0];
    expect(targetSi).toBeDefined();

    const { data: settleRes, error: settleErr } = await db.rpc('record_supplier_payment_atomic', {
      p_business_id: LOCAL_DEFAULT_BUSINESS_ID,
      p_supplier_invoice_id: targetSi!.id,
      p_amount_paise: targetSi!.balance_paise,
      p_method: 'upi',
    });

    expect(settleErr).toBeNull();
    expect(settleRes?.status).toBe('paid');
    expect(settleRes?.balance_paise).toBe(0);
  });
});

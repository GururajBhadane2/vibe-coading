import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import nextConfig from '../next.config';
import { GET as healthGet } from '@/app/api/health/route';
import { GET as invoicesGet, POST as invoicesPost } from '@/app/api/invoices/route';
import { GET as backupExportGet } from '@/app/api/backup/export/route';
import { POST as aiStatusPost } from '@/app/api/ai/status/route';
import { LOCAL_DEFAULT_BUSINESS_ID } from '@/lib/local-db/store';

vi.mock('next/headers', () => ({
  cookies: vi.fn(async () => ({
    get: () => undefined,
  })),
}));

describe('API Contracts & Security Header Configuration', () => {
  let tmpDbPath = '';

  beforeEach(() => {
    tmpDbPath = path.join(
      os.tmpdir(),
      `bizos-contract-db-${Date.now()}-${Math.random().toString(16).slice(2)}.json`
    );
    process.env.BIZOS_LOCAL_DB_PATH = tmpDbPath;
    process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://your-project-ref.supabase.co';
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'your-supabase-anon-or-publishable-key';
  });

  afterEach(() => {
    delete process.env.BIZOS_LOCAL_DB_PATH;
    if (tmpDbPath && fs.existsSync(tmpDbPath)) {
      fs.unlinkSync(tmpDbPath);
    }
  });

  it('declares mandatory HTTP security headers and disables X-Powered-By in next.config.ts', async () => {
    expect(nextConfig.poweredByHeader).toBe(false);
    const rules = await nextConfig.headers?.();
    const headers = rules?.[0]?.headers ?? [];
    const byKey = new Map(headers.map((h) => [h.key, h.value]));

    expect(byKey.get('X-Frame-Options')).toBe('DENY');
    expect(byKey.get('X-Content-Type-Options')).toBe('nosniff');
    expect(byKey.get('Referrer-Policy')).toBe('strict-origin-when-cross-origin');
    expect(byKey.get('Strict-Transport-Security')).toContain('max-age=');
    expect(byKey.get('Content-Security-Policy')).toContain("frame-ancestors 'none'");
    expect(byKey.get('Content-Security-Policy')).toContain("object-src 'none'");
  });

  it('reports truthful runtime readiness from GET /api/health', async () => {
    const res = await healthGet();
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.ok).toBe(true);
    expect(body.service).toBe('BizOS AI');
    expect(body.openAccess).toBe(true);
    expect(body.storageMode).toBe('local');
    expect(typeof body.geminiModel).toBe('string');
  });

  it('enforces same-origin CSRF protection and creates GST invoices atomically via POST /api/invoices', async () => {
    const badReq = new NextRequest('http://localhost:3000/api/invoices', {
      method: 'POST',
      headers: {
        host: 'localhost:3000',
        origin: 'https://evil-attacker.example',
        'content-type': 'application/json',
      },
      body: JSON.stringify({ items: [{ description: 'Item', quantity: 1, unitPricePaise: 1000 }] }),
    });
    const blocked = await invoicesPost(badReq);
    expect(blocked.status).toBe(403);

    const goodReq = new NextRequest('http://localhost:3000/api/invoices', {
      method: 'POST',
      headers: {
        host: 'localhost:3000',
        origin: 'http://localhost:3000',
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        sourceModule: 'retail',
        discountPaise: 0,
        paidPaise: 11800,
        paymentMethod: 'upi',
        items: [
          {
            description: 'Contract Test Item',
            quantity: 1,
            unitPricePaise: 10000,
            gstRateBps: 1800,
            discountPaise: 0,
          },
        ],
      }),
    });
    const createdRes = await invoicesPost(goodReq);
    expect(createdRes.status).toBe(201);
    const createdJson = await createdRes.json();
    expect(createdJson.ok).toBe(true);
    expect(createdJson.data.result.total_paise).toBe(11800);
    expect(createdJson.data.result.status).toBe('paid');

    const listReq = new NextRequest('http://localhost:3000/api/invoices', {
      method: 'GET',
      headers: { host: 'localhost:3000' },
    });
    const listRes = await invoicesGet(listReq);
    expect(listRes.status).toBe(200);
    const listJson = await listRes.json();
    expect(listJson.data.invoices.length).toBeGreaterThanOrEqual(1);
  });

  it('exports validated JSON backup scoped to the active business', async () => {
    const req = new NextRequest('http://localhost:3000/api/backup/export', {
      method: 'GET',
      headers: { host: 'localhost:3000' },
    });
    const res = await backupExportGet(req);
    expect(res.status).toBe(200);
    expect(res.headers.get('Content-Type')).toBe('application/json');
    const json = await res.json();
    expect(json.version).toBe('1.0');
    expect(json.business.id).toBe(LOCAL_DEFAULT_BUSINESS_ID);
    expect(Array.isArray(json.products)).toBe(true);
  });

  it('returns explicit 503 GEMINI_UNCONFIGURED contract from POST /api/ai/status when key is unset', async () => {
    const prevKey = process.env.GEMINI_API_KEY;
    delete process.env.GEMINI_API_KEY;
    try {
      const req = new NextRequest('http://localhost:3000/api/ai/status', {
        method: 'POST',
        headers: {
          host: 'localhost:3000',
          origin: 'http://localhost:3000',
        },
      });
      const res = await aiStatusPost(req);
      expect(res.status).toBe(503);
      const json = await res.json();
      expect(json.ok).toBe(false);
      expect(json.details?.code).toBe('GEMINI_UNCONFIGURED');
    } finally {
      if (prevKey !== undefined) {
        process.env.GEMINI_API_KEY = prevKey;
      }
    }
  });
});

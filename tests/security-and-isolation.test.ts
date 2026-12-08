import { describe, expect, it, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';
import {
  assertSameOrigin,
  escapeCsvCell,
  sanitizePromptInput,
  validateInvoiceFileBytes,
} from '@/lib/security';
import { checkRateLimit } from '@/lib/rate-limit';
import { extractedInvoiceSchema } from '@/lib/validation/schemas';
import {
  AiConfigurationError,
  AiQuotaError,
  checkAndLogAiAccess,
  generateStructuredGeminiJson,
  parseGeminiJsonResponse,
} from '@/lib/ai/gemini';
import { handleApiError } from '@/lib/api-response';
import { DEFAULT_GEMINI_MODEL, getGeminiModel } from '@/lib/env';

const mockGetUser = vi.fn();
const mockFrom = vi.fn();

vi.mock('@/lib/supabase/server', () => ({
  createSupabaseServerClient: vi.fn(async () => ({
    auth: { getUser: mockGetUser },
    from: mockFrom,
  })),
}));

vi.mock('next/headers', () => ({
  cookies: vi.fn(async () => ({
    get: () => undefined,
  })),
}));

describe('Security, Business Isolation & AI Validation', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://demo.supabase.co';
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'demo-anon-key';
    delete process.env.GEMINI_API_KEY;
    delete process.env.GEMINI_MODEL;
  });

  it('rejects cross-origin mutating requests (CSRF defense)', () => {
    const badReq = new NextRequest('https://bizos.app/api/invoices', {
      method: 'POST',
      headers: {
        host: 'bizos.app',
        origin: 'https://evil-attacker.example',
      },
    });
    expect(assertSameOrigin(badReq).ok).toBe(false);

    const goodReq = new NextRequest('https://bizos.app/api/invoices', {
      method: 'POST',
      headers: {
        host: 'bizos.app',
        origin: 'https://bizos.app',
      },
    });
    expect(assertSameOrigin(goodReq).ok).toBe(true);
  });

  it('validates uploaded invoice file magic bytes and rejects spoofed payloads', () => {
    const fakePng = new TextEncoder().encode('<script>alert(1)</script>');
    expect(validateInvoiceFileBytes(fakePng, 'image/png').valid).toBe(false);

    const validPdf = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34]);
    expect(validateInvoiceFileBytes(validPdf, 'application/pdf').valid).toBe(true);

    const validPng = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a]);
    expect(validateInvoiceFileBytes(validPng, 'image/png').valid).toBe(true);
  });

  it('neutralizes CSV formula injection payloads', () => {
    expect(escapeCsvCell('=CMD("calc")')).toBe('"\'=CMD(""calc"")"');
    expect(escapeCsvCell('+1+1')).toBe('"\'+1+1"');
    expect(escapeCsvCell('Normal Item')).toBe('"Normal Item"');
  });

  it('strips control characters from AI prompt inputs', () => {
    const cleaned = sanitizePromptInput('Profit?\u0000\u0007 this month');
    expect(cleaned).toBe('Profit? this month');
  });

  it('enforces sliding-window rate limits', () => {
    const key = `test-rl-${Date.now()}`;
    expect(checkRateLimit(key, 2, 60_000).allowed).toBe(true);
    expect(checkRateLimit(key, 2, 60_000).allowed).toBe(true);
    const blocked = checkRateLimit(key, 2, 60_000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThanOrEqual(1);
  });

  it('rejects unauthenticated requests and cross-business IDOR access', async () => {
    const { requireBusinessContext, AuthorizationError } = await import(
      '@/lib/auth/business-guard'
    );

    mockGetUser.mockResolvedValueOnce({ data: { user: null }, error: null });
    await expect(requireBusinessContext()).rejects.toBeInstanceOf(AuthorizationError);

    // Authenticated user belonging only to biz-A tries to request biz-B
    mockGetUser.mockResolvedValueOnce({
      data: { user: { id: 'user-1', email: 'a@test.in' } },
      error: null,
    });
    mockFrom.mockReturnValueOnce({
      select: () => ({
        eq: async () => ({
          data: [
            {
              business_id: 'biz-a',
              role: 'owner',
              businesses: { id: 'biz-a', name: 'Store A', owner_name: 'A' },
            },
          ],
          error: null,
        }),
      }),
    });

    await expect(requireBusinessContext('biz-b')).rejects.toMatchObject({
      status: 403,
    });
  });

  it('fails clearly with AiConfigurationError when GEMINI_API_KEY is missing', async () => {
    mockFrom.mockReturnValue({
      insert: async () => ({ error: null }),
    });
    await expect(
      checkAndLogAiAccess('biz-a', 'user-1', 'copilot', 50)
    ).rejects.toBeInstanceOf(AiConfigurationError);
  });

  it('validates extracted invoice JSON strictly before review', () => {
    const valid = extractedInvoiceSchema.parse({
      supplierName: 'Metro Wholesale',
      invoiceNumber: 'MW-2026-88',
      invoiceDate: '2026-12-01',
      dueDate: '2026-12-15',
      gstPaise: 18000,
      totalPaise: 118000,
      items: [
        {
          productName: 'Atta 5kg',
          quantity: 5,
          unitPricePaise: 20000,
          gstRateBps: 1800,
          lineTotalPaise: 118000,
        },
      ],
    });
    expect(valid.totalPaise).toBe(118000);

    expect(() =>
      extractedInvoiceSchema.parse({
        supplierName: 'Metro',
        invoiceNumber: '1',
        invoiceDate: 'invalid-date',
        dueDate: null,
        gstPaise: -10,
        totalPaise: 100,
        items: [],
      })
    ).toThrow();
  });

  it('defaults to gemini-3.5-flash-lite, strips fenced JSON, and falls back on 404 models', async () => {
    expect(getGeminiModel()).toBe(DEFAULT_GEMINI_MODEL);
    expect(DEFAULT_GEMINI_MODEL).toBe('gemini-3.5-flash-lite');

    expect(parseGeminiJsonResponse<{ ok: boolean }>('```json\n{"ok":true}\n```')).toEqual({
      ok: true,
    });

    process.env.GEMINI_MODEL = 'gemini-2.5-flash';
    const generateContent = vi
      .fn()
      .mockRejectedValueOnce(Object.assign(new Error('NOT_FOUND'), { status: 404 }))
      .mockResolvedValueOnce({
        text: '{"answer":"All good"}',
        usageMetadata: { promptTokenCount: 10, candidatesTokenCount: 5 },
      });

    const res = await generateStructuredGeminiJson<{ answer: string }>({
      ai: { models: { generateContent } } as unknown as Parameters<
        typeof generateStructuredGeminiJson
      >[0]['ai'],
      systemInstruction: 'Return JSON',
      contents: 'Status?',
    });

    expect(generateContent).toHaveBeenCalledTimes(2);
    expect(res.data.answer).toBe('All good');
    expect(res.model).toBe('gemini-3.5-flash-lite');

    const unconfiguredRes = handleApiError(new AiConfigurationError());
    expect(unconfiguredRes.status).toBe(503);

    const quotaRes = handleApiError(new AiQuotaError());
    expect(quotaRes.status).toBe(429);
  });
});

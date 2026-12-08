import { NextResponse } from 'next/server';
import { ZodError } from 'zod';
import { AuthorizationError } from '@/lib/auth/business-guard';
import { AiConfigurationError, AiQuotaError } from '@/lib/ai/gemini';

export function jsonOk<T>(data: T, status = 200) {
  return NextResponse.json({ ok: true, data }, { status });
}

export function jsonError(message: string, status = 400, details?: unknown) {
  return NextResponse.json(
    { ok: false, error: message, details: details ?? null },
    { status }
  );
}

export function handleApiError(err: unknown) {
  if (err instanceof AuthorizationError) {
    return jsonError(err.message, err.status);
  }
  if (err instanceof AiConfigurationError) {
    return jsonError(err.message, 503, { code: 'GEMINI_UNCONFIGURED' });
  }
  if (err instanceof AiQuotaError) {
    return jsonError(err.message, 429, { code: 'AI_QUOTA_EXCEEDED' });
  }
  if (err instanceof ZodError) {
    return jsonError('Validation failed', 400, err.issues);
  }
  if (err instanceof Error) {
    console.error('[BizOS API Error]', err.message);
    return jsonError(err.message, 400);
  }
  console.error('[BizOS API Unknown Error]', err);
  return jsonError('Unexpected server error', 500);
}

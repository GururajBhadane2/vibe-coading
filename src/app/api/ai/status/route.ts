import { NextRequest } from 'next/server';
import { z } from 'zod';
import { requireProtectedApi } from '@/lib/auth/request-guard';
import { getServerEnvStatus } from '@/lib/env';
import {
  checkAndLogAiAccess,
  generateStructuredGeminiJson,
  recordAiUsage,
} from '@/lib/ai/gemini';
import { handleApiError, jsonOk } from '@/lib/api-response';

const pingSchema = z.object({
  status: z.string().min(1),
});

/**
 * Verifies live server-to-Gemini connectivity on user demand and reports backend status.
 */
export async function POST(req: NextRequest) {
  let businessIdForLog: string | null = null;
  let userIdForLog: string | null = null;

  try {
    const ctx = await requireProtectedApi(req, {
      rateLimitKey: 'ai-status',
      limitPerMinute: 10,
    });
    businessIdForLog = ctx.business.id;
    userIdForLog = ctx.user.id;

    const env = getServerEnvStatus();
    const startedAt = Date.now();
    const ai = await checkAndLogAiAccess(
      ctx.business.id,
      ctx.user.id,
      'health_check',
      ctx.settings?.daily_ai_limit ?? 100
    );

    const result = await generateStructuredGeminiJson<unknown>({
      ai,
      systemInstruction: 'Return JSON strictly matching {"status": "ok"}.',
      contents: 'Connection health check.',
    });

    const parsed = pingSchema.parse(result.data);
    const latencyMs = Date.now() - startedAt;

    await recordAiUsage({
      businessId: ctx.business.id,
      userId: ctx.user.id,
      feature: 'health_check',
      status: 'success',
      model: result.model,
      promptTokens: result.promptTokens,
      completionTokens: result.completionTokens,
    });

    return jsonOk({
      connected: parsed.status.toLowerCase() === 'ok',
      model: result.model,
      latencyMs,
      storageMode: env.supabaseConfigured ? 'supabase' : 'local',
      businessId: ctx.business.id,
    });
  } catch (err) {
    if (businessIdForLog && userIdForLog) {
      await recordAiUsage({
        businessId: businessIdForLog,
        userId: userIdForLog,
        feature: 'health_check',
        status: 'error',
        errorMessage: err instanceof Error ? err.message : 'Verification error',
      });
    }
    return handleApiError(err);
  }
}

import { GoogleGenAI, type Part } from '@google/genai';
import { DEFAULT_GEMINI_MODEL, getGeminiApiKey, getGeminiModel } from '@/lib/env';
import { createSupabaseServerClient } from '@/lib/supabase/server';

const FALLBACK_GEMINI_MODELS = [
  DEFAULT_GEMINI_MODEL,
  'gemini-3.1-flash-lite',
  'gemini-3.5-flash',
] as const;

export class AiConfigurationError extends Error {
  constructor(message = 'GEMINI_API_KEY is not configured on the server.') {
    super(message);
    this.name = 'AiConfigurationError';
  }
}

export class AiQuotaError extends Error {
  constructor(message = 'Daily AI usage limit reached for this business.') {
    super(message);
    this.name = 'AiQuotaError';
  }
}

export function createGeminiClient(apiKey: string): GoogleGenAI {
  return new GoogleGenAI({ apiKey });
}

/**
 * Parses JSON returned by Gemini, stripping optional markdown code fences.
 */
export function parseGeminiJsonResponse<T>(rawText: string): T {
  const trimmed = rawText.trim();
  if (!trimmed) {
    throw new Error('Gemini returned an empty response.');
  }

  const unfenced = trimmed
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  return JSON.parse(unfenced) as T;
}

function isModelRetryableError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const status = 'status' in err ? Number((err as { status?: unknown }).status) : NaN;
  if (status === 404 || status === 503) return true;
  const msg = err instanceof Error ? err.message : String(err);
  return (
    msg.includes('NOT_FOUND') ||
    msg.includes('no longer available') ||
    msg.includes('UNAVAILABLE')
  );
}

export async function checkAndLogAiAccess(
  businessId: string,
  userId: string,
  feature: string,
  dailyLimit = 100
) {
  const apiKey = getGeminiApiKey();
  const supabase = await createSupabaseServerClient();

  if (!apiKey) {
    if (supabase) {
      await supabase.from('ai_usage_logs').insert({
        business_id: businessId,
        user_id: userId,
        feature,
        model: getGeminiModel(),
        status: 'unconfigured',
        error_message: 'Missing GEMINI_API_KEY',
      });
    }
    throw new AiConfigurationError(
      'BizOS Intelligence requires GEMINI_API_KEY in server environment variables. Configure it in .env.local or Vercel project settings.'
    );
  }

  if (supabase) {
    const startOfDay = new Date();
    startOfDay.setUTCHours(0, 0, 0, 0);
    const { count } = await supabase
      .from('ai_usage_logs')
      .select('id', { count: 'exact', head: true })
      .eq('business_id', businessId)
      .eq('status', 'success')
      .gte('created_at', startOfDay.toISOString());

    if ((count ?? 0) >= dailyLimit) {
      await supabase.from('ai_usage_logs').insert({
        business_id: businessId,
        user_id: userId,
        feature,
        model: getGeminiModel(),
        status: 'rate_limited',
        error_message: `Exceeded daily limit (${dailyLimit})`,
      });
      throw new AiQuotaError(`Daily AI limit (${dailyLimit} requests) reached for today.`);
    }
  }

  return createGeminiClient(apiKey);
}

export async function recordAiUsage(params: {
  businessId: string;
  userId: string;
  feature: string;
  status: 'success' | 'error';
  model?: string;
  promptTokens?: number;
  completionTokens?: number;
  errorMessage?: string;
}) {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return;
  await supabase.from('ai_usage_logs').insert({
    business_id: params.businessId,
    user_id: params.userId,
    feature: params.feature,
    model: params.model ?? getGeminiModel(),
    prompt_tokens: params.promptTokens ?? 0,
    completion_tokens: params.completionTokens ?? 0,
    status: params.status,
    error_message: params.errorMessage ?? '',
  });
}

export async function generateStructuredGeminiJson<T>(params: {
  ai: GoogleGenAI;
  systemInstruction: string;
  contents: string | Part[];
}): Promise<{ data: T; promptTokens: number; completionTokens: number; model: string }> {
  const candidateModels = Array.from(
    new Set([getGeminiModel(), ...FALLBACK_GEMINI_MODELS])
  );

  let lastError: unknown;
  for (let i = 0; i < candidateModels.length; i += 1) {
    const model = candidateModels[i];
    try {
      const response = await params.ai.models.generateContent({
        model,
        contents: params.contents,
        config: {
          systemInstruction: params.systemInstruction,
          responseMimeType: 'application/json',
          temperature: 0.2,
        },
      });

      const parsed = parseGeminiJsonResponse<T>(response.text ?? '');
      const usage = response.usageMetadata;

      return {
        data: parsed,
        promptTokens: usage?.promptTokenCount ?? 0,
        completionTokens: usage?.candidatesTokenCount ?? 0,
        model,
      };
    } catch (err) {
      lastError = err;
      const hasMoreCandidates = i < candidateModels.length - 1;
      if (!hasMoreCandidates || !isModelRetryableError(err)) {
        throw err;
      }
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error('Unable to generate Gemini structured response.');
}

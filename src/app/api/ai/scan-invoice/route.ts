import { NextRequest } from 'next/server';
import { requireProtectedApi } from '@/lib/auth/request-guard';
import {
  MAX_INVOICE_UPLOAD_BYTES,
  validateInvoiceFileBytes,
} from '@/lib/security';
import { extractedInvoiceSchema } from '@/lib/validation/schemas';
import {
  AiConfigurationError,
  AiQuotaError,
  checkAndLogAiAccess,
  generateStructuredGeminiJson,
  recordAiUsage,
} from '@/lib/ai/gemini';
import { handleApiError, jsonError, jsonOk } from '@/lib/api-response';

export async function POST(req: NextRequest) {
  let businessIdForLog: string | null = null;
  let userIdForLog: string | null = null;

  try {
    const ctx = await requireProtectedApi(req, {
      rateLimitKey: 'ai-invoice-scan',
      limitPerMinute: 12,
    });
    businessIdForLog = ctx.business.id;
    userIdForLog = ctx.user.id;

    const formData = await req.formData();
    const file = formData.get('file');
    if (!(file instanceof File)) {
      return jsonError('Please upload an invoice image (PNG/JPEG/WEBP) or PDF.', 400);
    }

    if (file.size > MAX_INVOICE_UPLOAD_BYTES) {
      return jsonError('Uploaded file exceeds the 5 MB limit.', 400);
    }

    const arrayBuffer = await file.arrayBuffer();
    const bytes = new Uint8Array(arrayBuffer);

    const validation = validateInvoiceFileBytes(bytes, file.type);
    if (!validation.valid) {
      return jsonError(validation.reason, 400);
    }

    const ai = await checkAndLogAiAccess(
      ctx.business.id,
      ctx.user.id,
      'invoice_scanner',
      ctx.settings?.daily_ai_limit ?? 100
    );

    const base64Data = Buffer.from(bytes).toString('base64');

    const systemInstruction = [
      'You are an expert Indian GST purchase invoice OCR and data extraction engine.',
      'Extract fields strictly into JSON using integer PAISE (1 INR = 100 paise) for all money amounts.',
      'GST rates must be integer basis points (e.g. 18% = 1800, 12% = 1200, 5% = 500, 0% = 0).',
      'Dates must be YYYY-MM-DD.',
      'Schema: { "supplierName": string, "invoiceNumber": string, "invoiceDate": "YYYY-MM-DD", "dueDate": "YYYY-MM-DD" | null, "gstPaise": number, "totalPaise": number, "confidenceNote": string, "items": [{ "productName": string, "quantity": number, "unitPricePaise": number, "gstRateBps": number, "lineTotalPaise": number }] }',
    ].join('\n');

    const result = await generateStructuredGeminiJson<unknown>({
      ai,
      systemInstruction,
      contents: [
        {
          inlineData: {
            data: base64Data,
            mimeType: validation.detectedMime,
          },
        },
        {
          text: 'Extract the supplier invoice details and line items accurately. Do not invent illegible items; note uncertainty in confidenceNote.',
        },
      ],
    });

    const extracted = extractedInvoiceSchema.parse(result.data);

    await recordAiUsage({
      businessId: ctx.business.id,
      userId: ctx.user.id,
      feature: 'invoice_scanner',
      status: 'success',
      promptTokens: result.promptTokens,
      completionTokens: result.completionTokens,
    });

    // Return for mandatory human review — NEVER auto-saved without verification
    return jsonOk({
      verified: false,
      extracted,
    });
  } catch (err) {
    if (err instanceof AiConfigurationError) {
      return jsonError(err.message, 503, { code: 'GEMINI_UNCONFIGURED' });
    }
    if (err instanceof AiQuotaError) {
      return jsonError(err.message, 429, { code: 'AI_QUOTA_EXCEEDED' });
    }
    if (businessIdForLog && userIdForLog) {
      await recordAiUsage({
        businessId: businessIdForLog,
        userId: userIdForLog,
        feature: 'invoice_scanner',
        status: 'error',
        errorMessage: err instanceof Error ? err.message : 'Scan error',
      });
    }
    return handleApiError(err);
  }
}

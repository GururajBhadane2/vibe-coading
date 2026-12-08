import type { NextRequest } from 'next/server';

const ALLOWED_UPLOAD_MIME_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'application/pdf',
]);

export const MAX_INVOICE_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB

/**
 * Verifies Origin / Referer on mutating API requests to prevent cross-site request forgery.
 */
export function assertSameOrigin(req: NextRequest): { ok: true } | { ok: false; reason: string } {
  const method = req.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') {
    return { ok: true };
  }

  const host = req.headers.get('host');
  const origin = req.headers.get('origin');
  const referer = req.headers.get('referer');

  if (!host) {
    return { ok: false, reason: 'Missing Host header' };
  }

  if (origin) {
    try {
      const originHost = new URL(origin).host;
      if (originHost !== host) {
        return { ok: false, reason: 'Cross-origin request rejected' };
      }
    } catch {
      return { ok: false, reason: 'Invalid Origin header' };
    }
  } else if (referer) {
    try {
      const refHost = new URL(referer).host;
      if (refHost !== host) {
        return { ok: false, reason: 'Cross-origin referer rejected' };
      }
    } catch {
      return { ok: false, reason: 'Invalid Referer header' };
    }
  }

  return { ok: true };
}

/**
 * Validates binary magic bytes of uploaded files so spoofed MIME types or filenames are rejected.
 */
export function validateInvoiceFileBytes(
  bytes: Uint8Array,
  declaredMimeType: string
): { valid: true; detectedMime: string } | { valid: false; reason: string } {
  if (!ALLOWED_UPLOAD_MIME_TYPES.has(declaredMimeType)) {
    return {
      valid: false,
      reason: 'Unsupported file type. Only PNG, JPEG, WEBP, and PDF are allowed.',
    };
  }

  if (bytes.byteLength === 0) {
    return { valid: false, reason: 'Uploaded file is empty.' };
  }

  if (bytes.byteLength > MAX_INVOICE_UPLOAD_BYTES) {
    return { valid: false, reason: 'File exceeds the 5 MB upload limit.' };
  }

  // PNG: 89 50 4E 47
  const isPng =
    bytes.length >= 4 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47;

  // JPEG: FF D8 FF
  const isJpeg =
    bytes.length >= 3 &&
    bytes[0] === 0xff &&
    bytes[1] === 0xd8 &&
    bytes[2] === 0xff;

  // WEBP: RIFF....WEBP
  const isWebp =
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50;

  // PDF: %PDF-
  const isPdf =
    bytes.length >= 5 &&
    bytes[0] === 0x25 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x44 &&
    bytes[3] === 0x46 &&
    bytes[4] === 0x2d;

  if (declaredMimeType === 'image/png' && isPng) return { valid: true, detectedMime: 'image/png' };
  if (declaredMimeType === 'image/jpeg' && isJpeg) return { valid: true, detectedMime: 'image/jpeg' };
  if (declaredMimeType === 'image/webp' && isWebp) return { valid: true, detectedMime: 'image/webp' };
  if (declaredMimeType === 'application/pdf' && isPdf) return { valid: true, detectedMime: 'application/pdf' };

  return {
    valid: false,
    reason: 'File content signature does not match the declared file type.',
  };
}

/**
 * Neutralizes CSV/Excel formula injection (DDE / CWE-1236) and escapes quotes.
 */
export function escapeCsvCell(value: string | number | null | undefined): string {
  const raw = value === null || value === undefined ? '' : String(value);
  const formulaPrefix = /^[=+\-@\t\r]/;
  const safe = formulaPrefix.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

/**
 * Sanitizes untrusted user text before embedding into AI prompts to reduce prompt injection surface.
 */
export function sanitizePromptInput(text: string, maxLength = 1000): string {
  return text
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .trim()
    .slice(0, maxLength);
}

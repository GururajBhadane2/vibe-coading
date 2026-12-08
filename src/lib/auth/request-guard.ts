import type { NextRequest } from 'next/server';
import {
  AuthorizationError,
  requireBusinessContext,
  type ActiveBusinessContext,
} from '@/lib/auth/business-guard';
import { assertSameOrigin } from '@/lib/security';
import { checkRateLimit } from '@/lib/rate-limit';

export async function requireProtectedApi(
  req: NextRequest,
  options: {
    requestedBusinessId?: string | null;
    rateLimitKey?: string;
    limitPerMinute?: number;
  } = {}
): Promise<ActiveBusinessContext> {
  const originCheck = assertSameOrigin(req);
  if (!originCheck.ok) {
    throw new AuthorizationError(originCheck.reason, 403);
  }

  const ctx = await requireBusinessContext(options.requestedBusinessId);

  const limit = options.limitPerMinute ?? 120;
  const bucketKey = `${options.rateLimitKey ?? 'api'}:${ctx.user.id}:${ctx.business.id}`;
  const rl = checkRateLimit(bucketKey, limit, 60_000);
  if (!rl.allowed) {
    throw new AuthorizationError(
      `Rate limit exceeded. Retry in ${rl.retryAfterSeconds}s.`,
      429
    );
  }

  return ctx;
}

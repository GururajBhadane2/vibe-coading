import { NextRequest } from 'next/server';
import { z } from 'zod';
import {
  ACTIVE_BUSINESS_COOKIE,
  requireBusinessContext,
} from '@/lib/auth/business-guard';
import { assertSameOrigin } from '@/lib/security';
import { handleApiError, jsonError, jsonOk } from '@/lib/api-response';

const switchSchema = z.object({
  businessId: z.string().uuid(),
});

export async function POST(req: NextRequest) {
  try {
    const originCheck = assertSameOrigin(req);
    if (!originCheck.ok) {
      return jsonError(originCheck.reason, 403);
    }

    const body = await req.json();
    const { businessId } = switchSchema.parse(body);

    // Confirm user is actually a member of the requested businessId
    await requireBusinessContext(businessId);

    const res = jsonOk({ businessId });
    res.cookies.set(ACTIVE_BUSINESS_COOKIE, businessId, {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      secure: process.env.NODE_ENV === 'production',
      maxAge: 60 * 60 * 24 * 30,
    });
    return res;
  } catch (err) {
    return handleApiError(err);
  }
}

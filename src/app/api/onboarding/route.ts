import { NextRequest } from 'next/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { onboardingSchema } from '@/lib/validation/schemas';
import { assertSameOrigin } from '@/lib/security';
import { checkRateLimit } from '@/lib/rate-limit';
import { ACTIVE_BUSINESS_COOKIE } from '@/lib/auth/business-guard';
import { handleApiError, jsonError, jsonOk } from '@/lib/api-response';

export async function POST(req: NextRequest) {
  try {
    const originCheck = assertSameOrigin(req);
    if (!originCheck.ok) {
      return jsonError(originCheck.reason, 403);
    }

    const supabase = await createSupabaseServerClient();
    if (!supabase) {
      return jsonError('Supabase environment is not configured.', 503);
    }

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return jsonError('Authentication required.', 401);
    }

    const rl = checkRateLimit(`onboarding:${user.id}`, 10, 60_000);
    if (!rl.allowed) {
      return jsonError('Too many requests. Please wait a moment.', 429);
    }

    const body = await req.json();
    const parsed = onboardingSchema.parse(body);

    const { data: businessId, error: rpcError } = await supabase.rpc(
      'create_business_with_onboarding',
      {
        p_name: parsed.name,
        p_business_type: parsed.businessType,
        p_owner_name: parsed.ownerName,
        p_email: parsed.email,
        p_phone: parsed.phone,
        p_address: parsed.address,
        p_state: parsed.state,
        p_gstin: parsed.gstin,
        p_currency: parsed.currency,
        p_modules: parsed.modules,
        p_is_demo: false,
      }
    );

    if (rpcError) {
      return jsonError(rpcError.message, 400);
    }

    const res = jsonOk({ businessId }, 201);
    res.cookies.set(ACTIVE_BUSINESS_COOKIE, String(businessId), {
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

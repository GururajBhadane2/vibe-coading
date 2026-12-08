import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { ACTIVE_BUSINESS_COOKIE } from '@/lib/auth/business-guard';
import { assertSameOrigin } from '@/lib/security';

export async function POST(req: NextRequest) {
  const originCheck = assertSameOrigin(req);
  if (!originCheck.ok) {
    return NextResponse.json({ ok: false, error: originCheck.reason }, { status: 403 });
  }

  const supabase = await createSupabaseServerClient();
  if (supabase) {
    await supabase.auth.signOut();
  }

  const res = NextResponse.json({ ok: true });
  res.cookies.delete(ACTIVE_BUSINESS_COOKIE);
  return res;
}

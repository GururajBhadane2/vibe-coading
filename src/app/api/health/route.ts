import { NextResponse } from 'next/server';
import { getServerEnvStatus } from '@/lib/env';

export async function GET() {
  const env = getServerEnvStatus();
  return NextResponse.json({
    ok: true,
    service: 'BizOS AI',
    supabaseConfigured: env.supabaseConfigured,
    geminiConfigured: env.geminiConfigured,
    timestamp: new Date().toISOString(),
  });
}

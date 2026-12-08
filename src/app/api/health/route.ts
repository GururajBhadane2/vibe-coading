import { NextResponse } from 'next/server';
import { getServerEnvStatus } from '@/lib/env';

export async function GET() {
  const env = getServerEnvStatus();
  return NextResponse.json({
    ok: true,
    service: 'BizOS AI',
    openAccess: !env.supabaseConfigured,
    storageMode: env.supabaseConfigured ? 'supabase' : 'local',
    supabaseConfigured: env.supabaseConfigured,
    geminiConfigured: env.geminiConfigured,
    geminiModel: env.geminiModel,
    timestamp: new Date().toISOString(),
  });
}

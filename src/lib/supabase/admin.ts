import { createClient } from '@supabase/supabase-js';
import { getPublicSupabaseConfig } from '@/lib/env';

export function createSupabaseAdminClient() {
  const { url, configured } = getPublicSupabaseConfig();
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ?? '';

  if (!configured || !serviceKey || serviceKey.includes('your-supabase')) {
    return null;
  }

  return createClient(url, serviceKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}

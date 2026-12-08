import { cookies } from 'next/headers';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import type { Business, BusinessSettings, ModuleKey } from '@/types/database';

export const ACTIVE_BUSINESS_COOKIE = 'bizos_business_id';

export interface ActiveBusinessContext {
  user: {
    id: string;
    email: string;
  };
  business: Business;
  businesses: Business[];
  settings: BusinessSettings | null;
  enabledModules: ModuleKey[];
  role: 'owner' | 'manager' | 'staff';
}

export class AuthorizationError extends Error {
  status: number;
  constructor(message: string, status = 401) {
    super(message);
    this.status = status;
  }
}

/**
 * Verifies authenticated session with Supabase Auth (`getUser()`) and
 * confirms active membership in the requested or cookie-selected business.
 * Prevents cross-business access (IDOR / BOLA).
 */
export async function requireBusinessContext(
  requestedBusinessId?: string | null
): Promise<ActiveBusinessContext> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    throw new AuthorizationError('Supabase environment is not configured.', 503);
  }

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    throw new AuthorizationError('Authentication required.', 401);
  }

  const { data: memberships, error: memError } = await supabase
    .from('business_members')
    .select('business_id, role, businesses(*)')
    .eq('user_id', user.id);

  if (memError) {
    throw new AuthorizationError(`Failed to verify business membership: ${memError.message}`, 500);
  }

  const rows = (memberships ?? []).filter((m) => m.businesses);
  if (rows.length === 0) {
    throw new AuthorizationError('NO_BUSINESS', 404);
  }

  const cookieStore = await cookies();
  const cookieBizId = cookieStore.get(ACTIVE_BUSINESS_COOKIE)?.value;
  const targetId = requestedBusinessId || cookieBizId;

  const matched =
    (targetId ? rows.find((r) => r.business_id === targetId) : undefined) ?? rows[0];

  if (requestedBusinessId && !rows.some((r) => r.business_id === requestedBusinessId)) {
    throw new AuthorizationError('Forbidden: you do not belong to this business.', 403);
  }

  const activeBusiness = matched.businesses as unknown as Business;
  const allBusinesses = rows.map((r) => r.businesses as unknown as Business);

  const [{ data: settings }, { data: modules }] = await Promise.all([
    supabase
      .from('business_settings')
      .select('*')
      .eq('business_id', activeBusiness.id)
      .maybeSingle(),
    supabase
      .from('enabled_modules')
      .select('module_key, enabled')
      .eq('business_id', activeBusiness.id),
  ]);

  const enabledModules = (modules ?? [])
    .filter((m) => m.enabled)
    .map((m) => m.module_key as ModuleKey);

  return {
    user: { id: user.id, email: user.email ?? '' },
    business: activeBusiness,
    businesses: allBusinesses,
    settings: settings as BusinessSettings | null,
    enabledModules,
    role: matched.role as 'owner' | 'manager' | 'staff',
  };
}

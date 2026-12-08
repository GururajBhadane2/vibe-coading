import { redirect } from 'next/navigation';
import {
  AuthorizationError,
  requireBusinessContext,
  type ActiveBusinessContext,
} from '@/lib/auth/business-guard';
import { getServerEnvStatus } from '@/lib/env';

export type PageContextResult =
  | { status: 'unconfigured' }
  | { status: 'ready'; ctx: ActiveBusinessContext };

export async function loadAppPageContext(): Promise<PageContextResult> {
  const env = getServerEnvStatus();
  if (!env.supabaseConfigured) {
    return { status: 'unconfigured' };
  }

  try {
    const ctx = await requireBusinessContext();
    return { status: 'ready', ctx };
  } catch (err) {
    if (err instanceof AuthorizationError) {
      if (err.message === 'NO_BUSINESS') {
        redirect('/onboarding');
      }
      if (err.status === 401) {
        redirect('/login');
      }
    }
    throw err;
  }
}

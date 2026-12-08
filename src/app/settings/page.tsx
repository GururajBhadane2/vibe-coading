import { AuthenticatedShell } from '@/components/layout/authenticated-shell';
import { getServerEnvStatus } from '@/lib/env';
import { SettingsClient } from '@/components/settings/settings-client';

export default async function SettingsPage() {
  return (
    <AuthenticatedShell>
      {(ctx) => {
        const envStatus = getServerEnvStatus();
        return (
          <SettingsClient
            business={ctx.business}
            settings={ctx.settings}
            enabledModules={ctx.enabledModules}
            envStatus={envStatus}
          />
        );
      }}
    </AuthenticatedShell>
  );
}

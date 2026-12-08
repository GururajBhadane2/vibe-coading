import Link from 'next/link';
import { AlertTriangle, KeyRound, Database } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';

export function SetupRequiredCard({
  title,
  message,
  kind = 'supabase',
}: {
  title: string;
  message: string;
  kind?: 'supabase' | 'gemini';
}) {
  return (
    <Card className="border-amber-200 bg-amber-50/70">
      <CardContent className="p-6 flex flex-col sm:flex-row items-start gap-4">
        <div className="h-11 w-11 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
          {kind === 'supabase' ? (
            <Database className="h-5 w-5" />
          ) : (
            <KeyRound className="h-5 w-5" />
          )}
        </div>
        <div className="space-y-1.5 flex-1">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-amber-600" />
            <h3 className="text-sm font-semibold text-amber-950">{title}</h3>
          </div>
          <p className="text-sm text-amber-900/80 leading-relaxed">{message}</p>
          <p className="text-xs text-amber-800/80">
            See <code className="font-mono bg-amber-100 px-1.5 py-0.5 rounded">.env.example</code> or{' '}
            <Link href="/settings" className="underline font-semibold">
              Settings
            </Link>{' '}
            for configuration status.
          </p>
        </div>
      </CardContent>
    </Card>
  );
}

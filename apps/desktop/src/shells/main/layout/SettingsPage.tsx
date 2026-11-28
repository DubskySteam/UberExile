import { Settings } from 'lucide-react';
import { EmptyState, PageLayout } from '@/shared/ui';

export function SettingsPage() {
  return (
    <PageLayout title="Settings" icon={Settings} scroll>
      <EmptyState title="Settings are being ported">
        Game, log file, network and update settings return with the platform port.
      </EmptyState>
    </PageLayout>
  );
}

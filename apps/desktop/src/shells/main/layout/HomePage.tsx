import { House } from 'lucide-react';
import { PROJECT } from '@/core/project';
import { Badge, Card, EmptyState, PageLayout } from '@/shared/ui';

const TOOLS = [
  'Dashboard',
  'Trade Manager',
  'Item Inspector',
  'Regex Generator',
  'Socket Helper',
  'Hotkeys',
  'Overlays',
  'Discord Presence',
];

export function HomePage() {
  return (
    <PageLayout title="Home" icon={House} badges={<Badge tone="accent">open source</Badge>}>
      <Card title="UberExile">
        <p className="text-sm">
          A desktop toolbox for Path of Exile, rebuilt in the open under the GPL. Source and issues:{' '}
          <span className="text-accent">{PROJECT.repoUrl}</span>
        </p>
      </Card>
      <EmptyState title="Tools are on their way">
        These arrive as they are ported to the new platform: {TOOLS.join(' · ')}.
      </EmptyState>
    </PageLayout>
  );
}

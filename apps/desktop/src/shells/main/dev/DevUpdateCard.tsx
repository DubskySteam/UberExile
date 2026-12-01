// Dev-only: fake an available update to check the prompt and the sidebar badge.
// Nothing is downloaded; "Install and restart" does nothing without a real pending update.

import { Button, Card } from '@/shared/ui';
import { useUpdater } from '../update/updater';

const SIMULATED = {
  status: 'available' as const,
  version: '9.9.9',
  notes: 'Simulated update to check the prompt.\n\nNothing is downloaded.',
  progress: null,
  error: null,
  dismissed: null,
};

export function DevUpdateCard() {
  const status = useUpdater((s) => s.status);
  const dismissed = useUpdater((s) => s.dismissed);
  return (
    <Card title="Update prompt">
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => useUpdater.setState(SIMULATED)}>Simulate update</Button>
        <Button
          onClick={() =>
            useUpdater.setState({ status: 'idle', version: null, notes: null, dismissed: null })
          }
        >
          Clear
        </Button>
      </div>
      <p className="mt-2 text-xs text-muted">
        Status: {status}
        {dismissed ? ` · "Later" for ${dismissed}` : ''}. The prompt shows bottom right (not on
        Settings → Updates); the sidebar badge pings until "Later".
      </p>
    </Card>
  );
}

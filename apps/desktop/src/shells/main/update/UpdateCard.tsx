import { useSettings } from '@/core/settings';
import { Button, Card } from '@/shared/ui';
import { checkForUpdate, installUpdate, useUpdater } from './updater';

/** Settings card for current version, check, install, check-on-start toggle. */
export function UpdateCard({ version }: { version: string }) {
  const { status, version: next, notes, progress, error } = useUpdater();
  const { settings, update } = useSettings();
  const busy = status === 'checking' || status === 'installing';

  return (
    <Card title="Updates">
      <p className="mb-2 text-sm">
        UberExile {version}
        {status === 'checking' && <span className="text-muted"> · checking…</span>}
        {status === 'current' && <span className="text-success"> · up to date</span>}
        {status === 'available' && <span className="text-accent"> · {next} is available</span>}
        {status === 'installing' && (
          <span className="text-accent">
            {' '}
            · downloading {next}
            {progress !== null ? ` (${Math.round(progress * 100)}%)` : '…'}
          </span>
        )}
      </p>
      {notes && (status === 'available' || status === 'installing') && (
        <p className="mb-2 whitespace-pre-line text-xs text-muted">{notes}</p>
      )}
      {error && (
        <p className="mb-2 text-xs text-danger">
          {status === 'error' ? 'Could not check for updates: ' : 'Update failed: '}
          {error}
        </p>
      )}
      <div className="mb-3 flex gap-2">
        {status === 'available' || status === 'installing' ? (
          <Button variant="primary" disabled={busy} onClick={() => void installUpdate()}>
            Install and restart
          </Button>
        ) : (
          <Button disabled={busy} onClick={() => void checkForUpdate()}>
            Check for updates
          </Button>
        )}
      </div>
      {status === 'installing' && (
        <p className="mb-3 text-xs text-muted">
          The installer opens and UberExile closes. It starts again when the install is done.
        </p>
      )}
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={settings.updateCheckOnStart}
          onChange={(e) => void update({ updateCheckOnStart: e.target.checked })}
        />
        Check for updates automatically (at start and every 6 hours)
      </label>
    </Card>
  );
}

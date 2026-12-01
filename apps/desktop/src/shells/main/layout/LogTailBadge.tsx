// Live Client.txt tail state, shown in Settings and the Dev panel.
import { useLogTail } from '@/core/log';
import { Badge } from '@/shared/ui';

const TONE = {
  watching: 'success',
  missing: 'danger',
  error: 'danger',
  stopped: 'neutral',
} as const;
const LABEL = {
  watching: 'watching',
  missing: 'file missing',
  error: 'error',
  stopped: 'stopped',
} as const;

export function LogTailBadge({ showPath = false }: { showPath?: boolean }) {
  const { state, path, error } = useLogTail();
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center gap-2">
        <Badge tone={TONE[state]}>{LABEL[state]}</Badge>
        {showPath && <span className="font-mono text-xs break-all text-muted">{path ?? '—'}</span>}
      </div>
      {error && <p className="text-xs text-danger">{error}</p>}
    </div>
  );
}

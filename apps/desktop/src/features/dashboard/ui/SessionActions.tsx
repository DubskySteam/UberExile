// Page header, right side: how long this session runs, and starting a new one.
import { RotateCcw } from 'lucide-react';
import { sessionStore } from '@/core/session/main';
import { formatDuration } from '@/shared/lib/time';
import { useNow } from '@/shared/lib/use-now';
import { Button } from '@/shared/ui';

export function SessionActions() {
  const startedAt = sessionStore.useStore((s) => s.startedAt);
  const now = useNow();
  return (
    <>
      <span className="ml-auto text-muted text-xs uppercase tracking-wide">Session</span>
      <span className="font-mono text-lg">{formatDuration(now - startedAt)}</span>
      <Button
        className="px-2 py-1 text-xs"
        title="Start a new session: clears this session's numbers and runs"
        onClick={() => sessionStore.dispatch('reset', Date.now())}
      >
        <RotateCcw className="size-3.5" /> New session
      </Button>
    </>
  );
}

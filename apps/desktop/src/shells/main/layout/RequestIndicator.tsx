// Sidebar request / rate-limit indicator. Reads the status the shared rate limiter reports.
import { Gauge, Hourglass, Loader2 } from 'lucide-react';
import { useState } from 'react';
import { type HttpLevel, indicatorText, laneWaitText, windowsText } from '@/core/net';
import { httpStatusStore } from '@/core/net/main';
import { cn } from '@/shared/ui';

const TONE: Record<HttpLevel, string> = {
  cooldown: 'text-danger',
  near: 'text-accent',
  busy: 'text-text',
  idle: 'text-muted',
};

function LevelIcon({ level }: { level: HttpLevel }) {
  if (level === 'cooldown') return <Hourglass size={17} />;
  if (level === 'busy') return <Loader2 size={17} className="animate-spin" />;
  return <Gauge size={17} />;
}

export function RequestIndicator() {
  const status = httpStatusStore.useStore();
  const [open, setOpen] = useState(false);
  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        title="Requests to GGG and poe.ninja and their rate limits"
        className={cn(
          'flex min-h-8 w-full items-center gap-3 rounded-[7px] px-3 py-1 text-left text-sm transition hover:bg-panel-2',
          TONE[status.level],
        )}
      >
        <LevelIcon level={status.level} />
        <span className="flex-1 truncate">{indicatorText(status)}</span>
      </button>
      {open && (
        <div className="absolute bottom-full left-0 z-10 mb-1 w-72 rounded-md border border-border bg-panel p-3 text-xs shadow-lg">
          <p className="mb-2 text-muted">
            Each site limits how often we may ask. Requests wait their turn instead of getting the
            IP blocked.
          </p>
          {status.lanes.length === 0 ? (
            <p className="text-muted">No requests sent yet.</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {status.lanes.map((l) => (
                <li key={l.key}>
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-medium">{l.label}</span>
                    <span className={TONE[l.level]}>{laneWaitText(l)}</span>
                  </div>
                  <p className="font-mono text-muted">{windowsText(l)}</p>
                  {l.pending > 0 && <p className="text-muted">{l.pending} queued or running</p>}
                  {l.recent429 && <p className="text-danger">Rate limit hit recently</p>}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

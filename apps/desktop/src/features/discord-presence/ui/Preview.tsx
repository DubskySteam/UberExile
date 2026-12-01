// Discord-style preview of the presence. The art is a placeholder for the app's `logo`.
import type { PresenceActivity } from '@uberexile/domain/presence';
import { Gamepad2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { formatElapsed } from '../format';

/** Current time, ticking every second only while `active` (and the preview is mounted). */
function useTick(active: boolean): number {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (!active) return;
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [active]);
  return now;
}

export function PresencePreview({
  activity,
  appName,
}: {
  activity: PresenceActivity;
  appName: string;
}) {
  const now = useTick(activity.startMs !== null);
  return (
    <div className="rounded-md border border-border bg-bg p-3">
      <p className="mb-2 text-[11px] font-semibold tracking-wide text-muted uppercase">
        Playing a game
      </p>
      <div className="flex gap-3">
        <div
          className="flex size-16 shrink-0 items-center justify-center rounded-lg bg-panel-2 text-accent"
          title={activity.largeText}
        >
          <Gamepad2 className="size-8" aria-hidden />
        </div>
        <div className="min-w-0 text-sm leading-snug">
          <p className="truncate font-semibold text-text">{appName}</p>
          {activity.details && <p className="truncate text-text">{activity.details}</p>}
          {activity.state && <p className="truncate text-muted">{activity.state}</p>}
          {activity.startMs !== null && (
            <p className="text-muted tabular-nums">
              {formatElapsed(now - activity.startMs)} elapsed
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

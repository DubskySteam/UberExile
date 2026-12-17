// Discord-style preview of the presence. Placeholder art: the real images (the game's logo,
// the app's `logo`) live on the Discord application.
import { PRESENCE_APP_IMAGE, type PresenceActivity } from '@uberexile/domain/presence';
import { Gamepad2, Hexagon } from 'lucide-react';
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
  const icon = (key: string) => (key === PRESENCE_APP_IMAGE ? Hexagon : Gamepad2);
  const LargeIcon = icon(activity.largeImageKey);
  const SmallIcon = activity.smallImageKey ? icon(activity.smallImageKey) : null;
  return (
    <div className="rounded-md border border-border bg-bg p-3">
      <p className="mb-2 text-[11px] font-semibold tracking-wide text-muted uppercase">
        Playing a game
      </p>
      <div className="flex gap-3">
        <div className="relative size-16 shrink-0">
          <div
            className="flex size-16 items-center justify-center rounded-lg bg-panel-2 text-accent"
            title={activity.largeText}
          >
            <LargeIcon className="size-8" aria-hidden />
          </div>
          {SmallIcon && (
            <div
              className="absolute -right-1 -bottom-1 flex size-6 items-center justify-center rounded-full border-2 border-bg bg-panel text-accent"
              title={activity.smallText ?? undefined}
            >
              <SmallIcon className="size-3.5" aria-hidden />
            </div>
          )}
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
      {activity.buttons.map((b) => (
        // Not a link: the preview only shows how the button looks in Discord.
        <p
          key={`${b.label}:${b.url}`}
          title={b.url}
          className="mt-2 rounded bg-panel-2 px-3 py-1.5 text-center text-sm font-medium text-text"
        >
          {b.label}
        </p>
      ))}
    </div>
  );
}

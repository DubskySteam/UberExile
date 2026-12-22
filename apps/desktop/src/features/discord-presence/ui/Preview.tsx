// Discord-style preview of the presence. Placeholder art: the real images (the game's logo,
// the app's `logo`) live on the Discord application.
import type { GameId } from '@uberexile/domain';
import { PRESENCE_APP_IMAGE, type PresenceActivity } from '@uberexile/domain/presence';
import { Hexagon } from 'lucide-react';
import { formatElapsed } from '../format';
import { useNow } from './usePresenceView';

const GAME_MARK: Record<GameId, string> = { poe1: 'PoE', poe2: 'PoE 2' };

function Picture({ imageKey, game, small }: { imageKey: string; game: GameId; small?: boolean }) {
  if (imageKey === PRESENCE_APP_IMAGE) {
    return <Hexagon className={small ? 'size-3' : 'size-8'} aria-hidden />;
  }
  return small ? (
    <span className="font-title text-[7px] font-semibold">{GAME_MARK[game]}</span>
  ) : (
    <span className="font-title text-lg font-semibold">{GAME_MARK[game]}</span>
  );
}

export function PresencePreview({
  activity,
  appName,
  game,
}: {
  activity: PresenceActivity;
  appName: string;
  game: GameId;
}) {
  const now = useNow(1000, activity.startMs !== null);
  return (
    <div className="flex min-w-0 flex-col gap-3 rounded-lg border border-border bg-bg/70 p-3.5">
      <p className="text-[11px] font-semibold tracking-wide text-soft uppercase">Playing a game</p>
      <div className="flex gap-3">
        <div className="relative size-18 shrink-0">
          <div
            className="flex size-18 items-center justify-center rounded-lg border border-accent/30 bg-linear-to-br from-panel-2 to-bg text-accent"
            title={activity.largeText}
          >
            <Picture imageKey={activity.largeImageKey} game={game} />
          </div>
          {activity.smallImageKey && (
            <div
              className="absolute -right-1 -bottom-1 flex size-6 items-center justify-center rounded-full border-2 border-bg bg-panel text-accent"
              title={activity.smallText ?? undefined}
            >
              <Picture imageKey={activity.smallImageKey} game={game} small />
            </div>
          )}
        </div>
        <div className="min-w-0 text-[13px] leading-[1.4] text-soft">
          <p className="truncate font-semibold text-text">{appName}</p>
          {activity.details && <p className="truncate">{activity.details}</p>}
          {activity.state && <p className="truncate">{activity.state}</p>}
          {activity.startMs !== null && (
            <p className="tabular-nums">{formatElapsed(now - activity.startMs)} elapsed</p>
          )}
        </div>
      </div>
      {activity.buttons.length > 0 && (
        <div className="grid auto-cols-fr grid-flow-col gap-2">
          {activity.buttons.map((b) => (
            // Not a link: the preview only shows how the button looks in Discord.
            <p
              key={`${b.label}:${b.url}`}
              title={b.url}
              className="truncate rounded bg-panel-2 px-3 py-1.5 text-center text-[13px] font-medium text-text"
            >
              {b.label}
            </p>
          ))}
        </div>
      )}
    </div>
  );
}

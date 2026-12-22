// The answer: the presence as Discord shows it, beside what friends see and how it is shown
// (as UberExile or CuteExile, also while the game is closed) and one line about it.
import { GAME_LABEL, type GameId } from '@uberexile/domain';
import type { PresenceActivity } from '@uberexile/domain/presence';
import { AnswerCard, CardTitle, Checkbox, Insight, Segmented } from '@/shared/ui';
import { appDisplayName } from '../format';
import { type DiscordPresenceSettings, PRESENCE_APPS, type PresenceAppKey } from '../settings';
import { usePresenceStore } from '../store';
import { PresencePreview } from './Preview';
import { useNow } from './usePresenceView';

const APP_OPTIONS = Object.entries(PRESENCE_APPS).map(([value, app]) => ({
  value: value as PresenceAppKey,
  label: app.name,
  title: `Discord shows "Playing ${app.name}"`,
}));

/** "updated 2 seconds ago", "updated 3 minutes ago". */
function updatedWords(ms: number): string {
  const s = Math.max(0, Math.round(ms / 1000));
  if (s < 5) return 'updated just now';
  if (s < 60) return `updated ${s} seconds ago`;
  const m = Math.floor(s / 60);
  if (m < 60) return `updated ${m} ${m === 1 ? 'minute' : 'minutes'} ago`;
  const h = Math.floor(m / 60);
  return `updated ${h} ${h === 1 ? 'hour' : 'hours'} ago`;
}

export function AnswerPanel({
  settings,
  update,
  game,
  activity,
  insight,
}: {
  settings: DiscordPresenceSettings;
  update(patch: Partial<DiscordPresenceSettings>): void;
  game: GameId;
  activity: PresenceActivity;
  insight: string | null;
}) {
  const sentAt = usePresenceStore((s) => s.sentAt);
  const now = useNow(5000, sentAt !== null);
  return (
    <AnswerCard className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-x-7">
      <div className={settings.enabled ? 'min-w-0' : 'min-w-0 opacity-50'}>
        <PresencePreview activity={activity} appName={appDisplayName(settings)} game={game} />
      </div>
      <div className="flex min-w-0 flex-col gap-3 py-1 text-sm">
        <div className="flex items-baseline justify-between gap-3">
          <CardTitle>What your friends see</CardTitle>
          {settings.enabled && sentAt !== null && (
            <span className="shrink-0 text-xs text-muted">{updatedWords(now - sentAt)}</span>
          )}
        </div>
        <fieldset
          disabled={!settings.enabled}
          className="m-0 flex flex-col gap-3 border-0 p-0 disabled:opacity-50"
        >
          <span className="flex items-center justify-between gap-3">
            <span className="text-soft">Show as</span>
            <fieldset
              disabled={settings.clientId !== ''}
              title={settings.clientId ? 'Your own application ID (Advanced) is in use' : undefined}
              className="m-0 border-0 p-0 disabled:opacity-50"
            >
              <Segmented<PresenceAppKey>
                aria-label="Discord application name"
                value={settings.application}
                onChange={(application) => update({ application })}
                options={APP_OPTIONS}
              />
            </fieldset>
          </span>
          <Checkbox
            checked={settings.showWithoutGame}
            onChange={(e) => update({ showWithoutGame: e.target.checked })}
            label={`Also while ${GAME_LABEL[game]} is closed ("Not in game")`}
          />
        </fieldset>
        {insight && <Insight className="mt-auto">{insight}</Insight>}
      </div>
    </AnswerCard>
  );
}

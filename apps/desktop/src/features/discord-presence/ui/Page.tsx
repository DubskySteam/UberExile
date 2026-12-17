// Discord Presence page: the lines, pictures and buttons on the left; status, preview and the
// own application id on the right.
import { GAME_LABEL } from '@uberexile/domain';
import { ChevronRight } from 'lucide-react';
import { useGameWindow } from '@/core/game';
import { useLeague } from '@/core/game/main';
import { sessionStore } from '@/core/session/main';
import { useFeatureSettings, useSettings } from '@/core/settings';
import { Badge, Card, Checkbox, Segmented } from '@/shared/ui';
import { appDisplayName, presenceActivity, statusView } from '../format';
import { discordPresenceOwner, PRESENCE_APPS, type PresenceAppKey } from '../settings';
import { usePresenceStore } from '../store';
import { ApplicationIdField } from './ApplicationIdField';
import { LineBuilder } from './LineBuilder';
import { PicturesButtons } from './PicturesButtons';
import { PresencePreview } from './Preview';

const APP_OPTIONS = Object.entries(PRESENCE_APPS).map(([value, app]) => ({
  value: value as PresenceAppKey,
  label: app.name,
  title: `Discord shows "Playing ${app.name}"`,
}));

export function DiscordPresencePage() {
  const [settings, update] = useFeatureSettings(discordPresenceOwner);
  const game = useSettings((s) => s.settings.game);
  const gameRunning = useGameWindow((s) => s.state !== 'notRunning');
  const league = useLeague(game);
  const session = sessionStore.useStore();
  const rpc = usePresenceStore((s) => s.rpc);
  const sendError = usePresenceStore((s) => s.sendError);

  const status = statusView(settings, gameRunning, rpc, sendError, game);
  const input = { session, league: league || null };
  const preview = presenceActivity(settings, gameRunning, input, game);
  const show = settings.show;
  const setShow = (next: typeof show) => update({ show: next });

  // Two columns that fit the page once the content area is wide enough; each scrolls inside if
  // space runs out. Narrower: one column (page scroll is the fallback).
  return (
    <div className="@container flex min-h-0 flex-1 flex-col">
      <div className="grid min-h-0 flex-1 gap-3 @3xl:grid-cols-[1.3fr_1fr] @3xl:grid-rows-[minmax(0,1fr)]">
        <Card fill title="Lines">
          <fieldset
            disabled={!settings.enabled}
            className="m-0 flex min-w-0 flex-col gap-4 border-0 p-0 disabled:opacity-50"
          >
            <LineBuilder show={show} league={league || null} onChange={setShow} />
            <div className="h-px bg-border" />
            <h3 className="font-title text-sm font-semibold tracking-wide text-accent uppercase">
              Pictures and buttons
            </h3>
            <PicturesButtons show={show} onChange={setShow} />
          </fieldset>
        </Card>
        <div className="flex min-h-0 flex-col gap-3 overflow-y-auto">
          <Card title="Status" actions={<Badge tone={status.tone}>{status.label}</Badge>}>
            <div className="flex flex-col gap-2">
              <Checkbox
                checked={settings.enabled}
                onChange={(e) => update({ enabled: e.target.checked })}
                label="Show on my Discord profile"
              />
              <Checkbox
                checked={settings.showWithoutGame}
                disabled={!settings.enabled}
                onChange={(e) => update({ showWithoutGame: e.target.checked })}
                label={`Also while ${GAME_LABEL[game]} is closed ("Not in game")`}
              />
              <fieldset
                disabled={!settings.enabled || settings.clientId !== ''}
                title={
                  settings.clientId ? 'Your own application ID (Advanced) is in use' : undefined
                }
                className="m-0 flex items-center gap-2 border-0 p-0 text-sm disabled:opacity-50"
              >
                <span className="text-muted">Show as</span>
                <Segmented<PresenceAppKey>
                  aria-label="Discord application name"
                  value={settings.application}
                  onChange={(application) => update({ application })}
                  options={APP_OPTIONS}
                />
              </fieldset>
            </div>
            {status.detail && <p className="mt-2 text-xs text-muted">{status.detail}</p>}
          </Card>
          <Card className="flex flex-1 flex-col" title="Preview">
            <PresencePreview activity={preview} appName={appDisplayName(settings)} />
            <p className="mt-2 text-xs text-muted">
              Needs the Discord desktop app with activity sharing on (Discord settings → Activity
              Privacy). Everything comes from Client.txt.
            </p>
            <details className="group mt-auto pt-3">
              <summary className="flex cursor-pointer list-none items-center gap-1 text-xs text-muted hover:text-text">
                <ChevronRight className="size-3.5 transition group-open:rotate-90" aria-hidden />
                Advanced: own application ID
              </summary>
              <div className="pt-2">
                <ApplicationIdField
                  value={settings.clientId}
                  onSave={(clientId) => update({ clientId })}
                />
              </div>
            </details>
          </Card>
        </div>
      </div>
    </div>
  );
}

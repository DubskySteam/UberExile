// Discord Presence page: on/off, status, field toggles, live preview, own app id.
import { GAME_LABEL } from '@uberexile/domain';
import { useGameWindow } from '@/core/game';
import { useLeague } from '@/core/game/main';
import { sessionStore } from '@/core/session/main';
import { useFeatureSettings, useSettings } from '@/core/settings';
import { Badge, Card, Checkbox, Segmented } from '@/shared/ui';
import { appDisplayName, presenceActivity, statusView } from '../format';
import { discordPresenceOwner, PRESENCE_APPS, type PresenceAppKey } from '../settings';
import { usePresenceStore } from '../store';
import { ApplicationIdField } from './ApplicationIdField';
import { FieldToggles } from './FieldToggles';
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
  const appName = appDisplayName(settings);

  // Two columns that fit the page once the content area is wide enough; the "Show"
  // list scrolls inside if space runs out. Narrower: one column (page scroll is the fallback).
  return (
    <div className="@container flex min-h-0 flex-1 flex-col">
      <div className="grid min-h-0 flex-1 gap-3 @3xl:grid-cols-2 @3xl:grid-rows-[minmax(0,1fr)]">
        <div className="flex min-h-0 flex-col gap-3">
          <Card title="Discord Presence" actions={<Badge tone={status.tone}>{status.label}</Badge>}>
            <Checkbox
              checked={settings.enabled}
              onChange={(e) => update({ enabled: e.target.checked })}
              label={`Show what I'm doing in ${GAME_LABEL[game]} on my Discord profile`}
            />
            <div className="mt-2 pl-6">
              <Checkbox
                checked={settings.showWithoutGame}
                disabled={!settings.enabled}
                onChange={(e) => update({ showWithoutGame: e.target.checked })}
                label={`Also while ${GAME_LABEL[game]} is closed ("Not in game")`}
              />
            </div>
            <fieldset
              disabled={!settings.enabled || settings.clientId !== ''}
              title={settings.clientId ? 'Your own application ID (Advanced) is in use' : undefined}
              className="m-0 mt-2 flex items-center gap-2 border-0 p-0 pl-6 text-sm disabled:opacity-50"
            >
              <span className="text-muted">Show as</span>
              <Segmented<PresenceAppKey>
                aria-label="Discord application name"
                value={settings.application}
                onChange={(application) => update({ application })}
                options={APP_OPTIONS}
              />
            </fieldset>
            {status.detail && <p className="mt-2 text-xs text-muted">{status.detail}</p>}
            <p className="mt-2 text-xs text-muted">
              Needs the Discord desktop app with activity sharing on (Discord settings → Activity
              Privacy). Everything comes from Client.txt; nothing is sent anywhere else.
            </p>
          </Card>
          <Card fill className="flex-1" title="Show">
            <FieldToggles
              show={settings.show}
              league={league || null}
              onChange={(show) => update({ show })}
            />
          </Card>
        </div>
        <div className="flex min-h-0 flex-col gap-3 overflow-y-auto">
          <Card title="Preview">
            <PresencePreview activity={preview} appName={appName} />
          </Card>
          <Card className="flex-1" title="Advanced">
            <ApplicationIdField
              value={settings.clientId}
              onSave={(clientId) => update({ clientId })}
            />
          </Card>
        </div>
      </div>
    </div>
  );
}

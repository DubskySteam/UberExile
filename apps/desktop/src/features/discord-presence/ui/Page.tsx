// Discord Presence page: the presence as Discord shows it beside what friends see on top; the
// lines and the pictures and buttons below.
import { ChevronRight } from 'lucide-react';
import { useLeague } from '@/core/game/main';
import { campaignShare, sessionStore } from '@/core/session/main';
import { Card } from '@/shared/ui';
import { presenceActivity, presenceCampaign, presenceInsight } from '../format';
import { AnswerPanel } from './AnswerPanel';
import { ApplicationIdField } from './ApplicationIdField';
import { LineBuilder } from './LineBuilder';
import { PicturesButtons } from './PicturesButtons';
import { usePresenceView } from './usePresenceView';

export function DiscordPresencePage() {
  const { settings, update, game, gameRunning, status } = usePresenceView();
  const league = useLeague(game);
  const session = sessionStore.useStore();
  const progress = campaignShare((s) => s.progress);

  const input = { session, league: league || null, campaign: presenceCampaign(progress, game) };
  const activity = presenceActivity(settings, gameRunning, input, game);
  const show = settings.show;
  const setShow = (next: typeof show) => update({ show: next });
  const off = !settings.enabled;

  // Below the answer: two columns once the content area is wide enough, each scrolling inside
  // if space runs out; narrower, one column.
  return (
    <div className="@container flex min-h-0 flex-1 flex-col gap-3">
      <AnswerPanel
        settings={settings}
        update={update}
        game={game}
        activity={activity}
        insight={presenceInsight(status, settings, input)}
      />
      <div className="grid min-h-0 flex-1 gap-3 @3xl:grid-cols-[1.55fr_1fr] @3xl:grid-rows-[minmax(0,1fr)]">
        <Card
          fill
          title="Lines"
          actions={
            <span className="text-xs text-muted">
              drag a part, or use the arrows, to change its place
            </span>
          }
        >
          <fieldset disabled={off} className="m-0 h-full min-w-0 border-0 p-0 disabled:opacity-50">
            <LineBuilder show={show} input={input} game={game} disabled={off} onChange={setShow} />
          </fieldset>
        </Card>
        <Card fill title="Pictures and buttons">
          <div className="flex min-h-full flex-col gap-4">
            <fieldset disabled={off} className="m-0 min-w-0 border-0 p-0 disabled:opacity-50">
              <PicturesButtons show={show} onChange={setShow} />
            </fieldset>
            <details className="group mt-auto border-t border-border pt-3">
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
          </div>
        </Card>
      </div>
    </div>
  );
}

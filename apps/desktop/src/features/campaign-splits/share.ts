// Main window only: hands the run to core, where Discord Presence picks it up: the one in progress,
// a Hardcore run that died until Get ready, or a finished one while the player is still where it
// finished. Built from the widget's state, which already follows the run.
import type { GameId } from '@uberexile/domain';
import type { FeatureContext } from '@/core/feature';
import { type CampaignProgress, setCampaignProgress } from '@/core/session/main';
import type { SplitsWidgetState } from './state';
import { widgetStore } from './widget-sync';

export function campaignProgress(s: SplitsWidgetState, game: GameId): CampaignProgress | null {
  const r = s.run;
  const status = r?.status === 'finished' && !r.endedHere ? null : r?.status;
  if (!r || (status !== 'live' && status !== 'died' && status !== 'finished')) return null;
  const live = status === 'live';
  return {
    game,
    status,
    category: r.category,
    act: r.act,
    vsBestMs: r.delta,
    // Steady between log lines: both move by the same time while the clock runs.
    clockStartMs: live && !r.paused && r.lastAt !== null ? r.lastAt - r.activeMs : null,
    timeMs: live ? null : r.activeMs,
    bestMs: r.best,
  };
}

interface Source {
  getState(): SplitsWidgetState;
  subscribe(listener: () => void): () => void;
}

const widgetSource: Source = {
  getState: () => widgetStore.getState(),
  subscribe: (l) => widgetStore.useStore.subscribe(l),
};

/** Publishes the run now and on every change of the widget's state. Returns a disposer. */
export function activateCampaignShare(
  ctx: Pick<FeatureContext, 'getGame'>,
  store: Source = widgetSource,
  publish: (p: CampaignProgress | null) => void = setCampaignProgress,
): () => void {
  const push = () => publish(campaignProgress(store.getState(), ctx.getGame()));
  push();
  const off = store.subscribe(push);
  return () => {
    off();
    publish(null);
  };
}
